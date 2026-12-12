'use strict';
/* Keyword Blocker popup: keyword lists (all sites / this site), hide or blur, whole-word matching, per-site on/off and
   container selector, global on/off, and "run automatically" through optional host permissions. */
const $ = (id) => document.getElementById(id);
const KEYS = { enabled: true, keywords: [], sites: {}, mode: 'hide', wholeWord: true };
const MAX_WORDS = 500;

let tab = null;
let canRun = false;
let isWeb = false;
let host = '';
let hasSite = false;
let hasAll = false;
let list = 'global';
let settings = structuredClone(KEYS);

const site = () => settings.sites[host] || {};

async function save(patch) {
  Object.assign(settings, patch);
  await chrome.storage.local.set(patch);
  await applyNow();
}
async function saveSite(mutate) {
  const sites = structuredClone(settings.sites || {});
  const entry = sites[host] || {};
  mutate(entry);
  if (!entry.keywords?.length) delete entry.keywords;
  if (!entry.selector) delete entry.selector;
  if (!entry.disabled) delete entry.disabled;
  if (Object.keys(entry).length) sites[host] = entry; else delete sites[host];
  await save({ sites });
}

/** Re-run the blocker on the current tab now (activeTab) and show its count. */
async function applyNow() {
  render();
  if (!canRun) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/blocker.js'] });
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => window.__egKeywordBlocker?.refresh() ?? null });
    $('count').textContent = String(res?.result?.count ?? 0);
  } catch (err) {
    console.warn('Editgoo Keyword Blocker: cannot reach this page', err);
  }
}

function words() { return list === 'global' ? settings.keywords || [] : site().keywords || []; }

function renderChips() {
  const box = $('chips');
  const items = words();
  if (!items.length) {
    box.replaceChildren(EG.el('div', { class: 'eg-empty' }, list === 'global' ? 'No keywords yet. Add words to hide posts that contain them.' : `No extra keywords for ${host || 'this site'}.`));
    return;
  }
  box.replaceChildren(...items.map((word) => EG.el('span', { class: 'chip', title: word },
    EG.el('span', { class: 'chip-text' }, word),
    EG.el('button', { type: 'button', 'aria-label': `Remove ${word}`, onclick: () => removeWord(word) }, '×'))));
}

function render() {
  $('enabled').checked = settings.enabled !== false;
  $('paused').hidden = settings.enabled !== false;
  $('site-on').checked = !site().disabled;
  $('site-on').disabled = !canRun;
  $('n-global').textContent = String((settings.keywords || []).length);
  $('n-site').textContent = String((site().keywords || []).length);
  for (const b of document.querySelectorAll('#mode-tabs [data-mode]')) b.setAttribute('aria-selected', String(b.dataset.mode === settings.mode));
  $('whole-word').checked = settings.wholeWord !== false;
  if (document.activeElement !== $('selector')) $('selector').value = site().selector || '';
  $('kw-hint').textContent = list === 'global'
    ? 'Words on the "All sites" list are blocked everywhere. Separate several words with commas.'
    : `Extra words blocked only on ${host || 'this site'}.`;
  $('auto-all').checked = hasAll;
  $('auto-site').checked = hasAll || hasSite;
  $('auto-site').disabled = hasAll || !isWeb;
  $('auto-hint').textContent = hasAll ? 'Keywords are blocked on every website as pages load.'
    : hasSite ? `Keywords are blocked on ${host} as pages load.`
      : 'Without this, keywords are blocked on a page when you open this popup.';
  renderChips();
}

async function addWords(text) {
  const incoming = text.split(/[,\n;]/).map((w) => w.trim().replace(/\s+/g, ' ')).filter((w) => w.length >= 1 && w.length <= 100);
  if (!incoming.length) return;
  const current = words();
  const seen = new Set(current.map((w) => w.toLowerCase()));
  const next = [...current];
  for (const w of incoming) if (!seen.has(w.toLowerCase()) && next.length < MAX_WORDS) { seen.add(w.toLowerCase()); next.push(w); }
  if (list === 'global') await save({ keywords: next });
  else await saveSite((e) => { e.keywords = next; });
}
async function removeWord(word) {
  const next = words().filter((w) => w !== word);
  if (list === 'global') await save({ keywords: next });
  else await saveSite((e) => { e.keywords = next; });
}

$('add-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = $('kw-input');
  const text = input.value;
  input.value = '';
  await addWords(text);
  input.focus();
});

EG.tabs($('kw-tabs'), (name) => { list = name; render(); });
$('enabled').addEventListener('change', () => save({ enabled: $('enabled').checked }));
$('site-on').addEventListener('change', () => saveSite((e) => { e.disabled = !$('site-on').checked; }));
for (const b of document.querySelectorAll('#mode-tabs [data-mode]')) b.addEventListener('click', () => save({ mode: b.dataset.mode }));
$('whole-word').addEventListener('change', () => save({ wholeWord: $('whole-word').checked }));
$('save-selector').addEventListener('click', async () => {
  const value = $('selector').value.trim();
  if (value) {
    try { document.querySelector(value); } catch { EG.toast('That is not a valid CSS selector.', 'error'); return; }
  }
  await saveSite((e) => { e.selector = value; });
  EG.toast(value ? 'Post container saved' : 'Automatic post detection', 'ok');
});

$('auto-site').addEventListener('change', async (event) => {
  const box = event.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.request(tab.url); } catch (err) { console.warn(err); }
    if (!granted) { box.checked = false; EG.toast('Permission was not granted.', 'error'); return; }
    hasSite = true;
    EG.toast(`Always on for ${host}`, 'ok');
  } else {
    await SiteAccess.revoke(tab.url);
    hasSite = false;
  }
  render();
});
$('auto-all').addEventListener('change', async (event) => {
  const box = event.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.requestAll(); } catch (err) { console.warn(err); }
    if (!granted) { box.checked = false; EG.toast('Permission was not granted.', 'error'); return; }
    hasAll = true;
    EG.toast('Keyword blocking runs on all websites', 'ok');
  } else {
    await SiteAccess.revokeAll();
    hasAll = false;
    hasSite = isWeb ? await SiteAccess.has(tab.url) : false;
  }
  render();
});

// Live count from the page (the content script reports it for the badge).
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === 'kb-count' && tab && sender.tab?.id === tab.id) $('count').textContent = String(message.count);
});

(async () => {
  settings = { ...structuredClone(KEYS), ...(await chrome.storage.local.get(KEYS)) };
  tab = await EG.activeTab();
  canRun = !!tab && EG.canScript(tab.url);
  isWeb = canRun && /^https?:/i.test(tab.url);
  hasAll = await SiteAccess.hasAll();
  if (canRun) {
    const u = new URL(tab.url);
    host = u.hostname || u.protocol.replace(':', '');
    $('host').textContent = host;
    $('host').title = host;
    $('auto-host').textContent = host;
    hasSite = isWeb ? await SiteAccess.has(tab.url) : false;
  } else {
    document.body.classList.add('is-restricted');
    $('restricted').hidden = false;
    for (const t of document.querySelectorAll('[data-tab="site"]')) t.disabled = true;
  }
  await applyNow();
})();
