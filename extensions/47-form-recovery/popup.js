'use strict';
/* Form Recovery popup: saved text of this page (Restore only on click, Copy, Delete), all saved text, delete
   everything, autosave on/off per site or for all sites, and settings. */
const $ = (sel) => document.querySelector(sel);
const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_ga|ref_src)$/i;
const PAGE_FILES = ['js/sensitive.js', 'content/fields.js'];
const TRASH = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
const DEFAULTS = { days: 7, skipOff: true, disabledSites: [] };

let tab = null;
let pageKey = '';
let canUse = false;
let present = {}; // field key -> true when the field is on the page now
let access = { all: false, site: false };

function normUrl(href) {
  const u = new URL(href);
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
  return u.origin + u.pathname + (u.searchParams.toString() ? `?${u.searchParams}` : '');
}
function svg(markup) { const t = document.createElement('template'); t.innerHTML = markup; return t.content.firstChild; }
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
function ago(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function armed(label, action) {
  const btn = EG.el('button', { type: 'button', class: 'eg-icon-btn delete', title: label, 'aria-label': label }, svg(TRASH));
  let timer = 0;
  btn.addEventListener('click', () => {
    if (btn.classList.contains('armed')) { clearTimeout(timer); action(); return; }
    btn.classList.add('armed');
    btn.replaceChildren('Delete?');
    timer = setTimeout(() => { btn.classList.remove('armed'); btn.replaceChildren(svg(TRASH)); }, 3000);
  });
  return btn;
}
function armedButton(btn, confirmText, action) {
  const text = btn.textContent;
  let timer = 0;
  btn.addEventListener('click', () => {
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed');
      btn.textContent = confirmText;
      timer = setTimeout(() => { btn.classList.remove('armed'); btn.textContent = text; }, 3000);
      return;
    }
    clearTimeout(timer);
    btn.classList.remove('armed');
    btn.textContent = text;
    action();
  });
}

async function getSettings() {
  const { 'fr:settings': s } = await chrome.storage.local.get('fr:settings');
  return { ...DEFAULTS, ...(s || {}) };
}
async function setSettings(patch) {
  const s = await getSettings();
  await chrome.storage.local.set({ 'fr:settings': { ...s, ...patch } });
}
async function allPages() {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all).filter(([k, v]) => k.startsWith('fr:') && k !== 'fr:settings' && v?.fields && Object.keys(v.fields).length)
    .map(([, v]) => v).sort((a, b) => (b.updated || 0) - (a.updated || 0));
}
const entriesOf = (record) => Object.values(record?.fields || {}).sort((a, b) => b.updated - a.updated);

/** Page helpers only (no autosave): find fields, restore on request. Uses the activeTab grant of this click. */
async function inPage(func, args = []) {
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: PAGE_FILES });
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
  return result;
}

async function deleteEntry(url, key) {
  const storeKey = `fr:${url}`;
  const record = (await chrome.storage.local.get(storeKey))[storeKey];
  if (!record?.fields?.[key]) return;
  delete record.fields[key];
  record.updated = Date.now();
  if (Object.keys(record.fields).length) await chrome.storage.local.set({ [storeKey]: record });
  else await chrome.storage.local.remove(storeKey);
  EG.toast('Saved text deleted');
}

async function restoreEntry(entry) {
  try {
    const res = await inPage((e, s) => window.__egFRFields.restore(e, s), [entry, await getSettings()]);
    if (res?.ok) EG.toast(`Restored into "${entry.label}"`);
    else if (res?.error === 'sensitive') EG.toast('That field is now a protected field, so nothing was restored.', 'error');
    else EG.toast('That field is not on the page now. Use Copy instead.', 'error');
  } catch { EG.toast('Could not restore on this page. Use Copy instead.', 'error'); }
}

// ------------------------------------------------------------------ rendering
function entryItem(entry) {
  const here = !!present[entry.key];
  return EG.el('div', { class: 'eg-list-item entry', dataset: { key: entry.key } },
    EG.el('div', { class: 'entry-top' },
      EG.el('b', { class: 'label eg-truncate', title: entry.key }, entry.label),
      here ? null : EG.el('span', { class: 'eg-badge eg-badge-muted' }, 'Not on this page'),
      EG.el('span', { class: 'time' }, ago(entry.updated))),
    EG.el('div', { class: 'preview' }, entry.value),
    EG.el('div', { class: 'entry-actions' },
      EG.el('button', { type: 'button', class: 'eg-btn eg-btn-sm eg-btn-primary restore', disabled: !canUse || !here, title: 'Put this text back into its field', onclick: () => restoreEntry(entry) }, 'Restore'),
      EG.el('button', { type: 'button', class: 'eg-btn eg-btn-sm copy', onclick: async () => { await EG.copy(entry.value); EG.toast('Copied'); } }, 'Copy'),
      EG.el('span', { class: 'eg-grow' }),
      entry.truncated ? EG.el('span', { class: 'eg-small eg-muted' }, 'first 20,000 characters') : null,
      armed('Delete this saved text', () => deleteEntry(pageKey, entry.key))));
}

async function render() {
  const pages = await allPages();
  const here = pages.find((p) => p.url === pageKey);
  const entries = entriesOf(here);
  const total = pages.reduce((n, p) => n + Object.keys(p.fields).length, 0);
  const unknown = entries.map((e) => e.key).filter((k) => !(k in present));
  if (canUse && unknown.length) {
    try {
      const found = await inPage((k) => window.__egFRFields.present(k), [unknown]);
      unknown.forEach((k, i) => { present[k] = !!found[i]; });
    } catch { /* keep them marked as not on the page */ }
  }
  $('#page-count').textContent = entries.length ? `(${entries.length})` : '';
  $('#all-count').textContent = total ? `(${total})` : '';
  $('#page-list').replaceChildren(...(entries.length ? entries.map(entryItem)
    : [EG.el('div', { class: 'empty-small' }, canUse ? 'No saved text for this page.' : 'Open a web page to see its saved text.')]));
  $('#delete-page').hidden = !entries.length;

  $('#all-info').textContent = `${plural(total, 'saved text')} on ${plural(pages.length, 'page')}`;
  $('#all-list').replaceChildren(...(pages.length ? pages.map((p) => EG.el('div', { class: 'page-group', dataset: { url: p.url } },
    EG.el('div', { class: 'page-head' },
      EG.el('a', { href: p.url, class: 'eg-truncate', title: p.url, onclick: (e) => { e.preventDefault(); chrome.tabs.create({ url: p.url }); } }, p.title || p.url),
      armed(`Delete the saved text of ${p.title || p.url}`, async () => { await chrome.storage.local.remove(`fr:${p.url}`); EG.toast('Deleted'); })),
    EG.el('span', { class: 'page-sub eg-truncate' }, `${EG.hostname(p.url)} · ${plural(Object.keys(p.fields).length, 'field')} · ${ago(p.updated)}`),
    ...entriesOf(p).slice(0, 3).map((f) => EG.el('span', { class: 'mini eg-truncate' }, EG.el('b', {}, `${f.label}: `), f.value.replace(/\s+/g, ' ')))))
    : [EG.el('div', { class: 'empty-small' }, 'Nothing saved.')]));
  $('#delete-all').disabled = !pages.length;
}

// ------------------------------------------------------------------ autosave switches
async function renderAccess() {
  const web = canUse && /^https?:/i.test(tab?.url || '');
  const host = web ? EG.hostname(tab.url) : '';
  const s = await getSettings();
  access = { all: await SiteAccess.hasAll(), site: web ? await SiteAccess.has(tab.url) : false };
  const paused = web && s.disabledSites.includes(host);
  const siteOn = web && (access.all || access.site) && !paused;
  $('#auto-all').checked = access.all;
  $('#auto-site').checked = siteOn;
  $('#auto-site').disabled = !web;
  $('#site-label').textContent = web ? `Autosave on ${host}` : 'Autosave on this site';
  $('#auto-hint').textContent = siteOn ? `On: what you type in ordinary fields on ${host} is saved on this device.`
    : paused ? `Off for ${host}${access.all ? ' (on for other sites)' : ''}.`
      : access.all ? 'On for all sites.' : 'Off: nothing is saved until you turn autosave on.';
}

async function startHere() {
  // The page script normally starts with the next page load; start it now on this tab too.
  try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [...PAGE_FILES, 'content/recorder.js'] }); } catch { /* next load */ }
}

$('#auto-site').addEventListener('change', async (e) => {
  const url = tab?.url;
  if (!url) return;
  const host = EG.hostname(url);
  if (e.target.checked) {
    if (!access.all && !access.site) {
      const ok = await SiteAccess.request(url); // first await: Chrome needs the click for the prompt
      if (!ok) { EG.toast('Permission not granted.', 'error'); renderAccess(); return; }
    }
    const s = await getSettings();
    await setSettings({ disabledSites: s.disabledSites.filter((h) => h !== host) });
    await startHere();
  } else {
    if (access.site) await SiteAccess.revoke(url);
    if (access.all) {
      const s = await getSettings();
      if (!s.disabledSites.includes(host)) await setSettings({ disabledSites: [...s.disabledSites, host] });
    }
  }
  renderAccess();
});
$('#auto-all').addEventListener('change', async (e) => {
  if (e.target.checked) {
    const ok = await SiteAccess.requestAll();
    if (!ok) EG.toast('Permission not granted.', 'error');
    else if (canUse) await startHere();
  } else await SiteAccess.revokeAll();
  renderAccess();
});

// ------------------------------------------------------------------ settings + delete controls
$('#days').addEventListener('change', async (e) => { await setSettings({ days: Number(e.target.value) }); EG.toast(`Saved text is kept for ${e.target.selectedOptions[0].textContent}`); });
$('#skip-off').addEventListener('change', (e) => setSettings({ skipOff: e.target.checked }));
armedButton($('#delete-page'), 'Click again to delete', async () => { await chrome.storage.local.remove(`fr:${pageKey}`); EG.toast('Deleted'); });
armedButton($('#delete-all'), 'Click again to delete everything', async () => {
  const keys = Object.keys(await chrome.storage.local.get(null)).filter((k) => k.startsWith('fr:') && k !== 'fr:settings');
  await chrome.storage.local.remove(keys);
  EG.toast('All saved text deleted');
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (Object.keys(changes).some((k) => k.startsWith('fr:') && k !== 'fr:settings')) render();
  if (changes['fr:settings']) renderAccess();
});

(async function init() {
  EG.tabs(document.querySelector('.eg-tabs'));
  const s = await getSettings();
  $('#days').value = String(s.days);
  $('#skip-off').checked = s.skipOff !== false;
  tab = await EG.activeTab();
  canUse = !!tab?.id && EG.canScript(tab.url) && /^https?:/i.test(tab.url);
  if (canUse) {
    pageKey = normUrl(tab.url);
    try {
      const keys = entriesOf((await chrome.storage.local.get(`fr:${pageKey}`))[`fr:${pageKey}`]).map((f) => f.key);
      const found = keys.length ? await inPage((k) => window.__egFRFields.present(k), [keys]) : [];
      present = Object.fromEntries(keys.map((k, i) => [k, !!found[i]]));
    } catch {
      canUse = false;
    }
  }
  if (!canUse) {
    $('#page-notice').textContent = 'Form Recovery works on normal web pages (http and https). Chrome does not allow extensions on browser pages, the Web Store or other extensions.';
    $('#page-notice').hidden = false;
  }
  await render();
  await renderAccess();
})();
