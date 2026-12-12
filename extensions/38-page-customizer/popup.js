'use strict';
/* Page Customizer popup: live preview on the current tab (activeTab + scripting), settings saved per site in
   chrome.storage.local under "site:<hostname>", optional host access for automatic apply on revisits. */
const $ = (id) => document.getElementById(id);
const DEFAULTS = Object.freeze({ scale: 100, lineHeight: 0, letterSpacing: 0, wordSpacing: 0, width: 0, font: 'default' });
const WIDTH_MIN = 480;
const WIDTH_STEP = 40;
const WIDTH_DEFAULT_POS = 28; // right end of the slider = site default (no limit)

let tab = null;
let host = '';
let canRun = false;
let state = { ...DEFAULTS };

const isDefault = (s) => Object.keys(DEFAULTS).every((k) => s[k] === DEFAULTS[k]);
const siteKey = (h) => `site:${h}`;
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

// ---- slider <-> value mapping
const toLineHeight = (pos) => (pos > 0 ? round(1 + (pos - 1) * 0.1, 1) : 0);
const fromLineHeight = (v) => (v > 0 ? Math.round((v - 1) / 0.1) + 1 : 0);
const toLetter = (pos) => round(pos * 0.01);
const fromLetter = (v) => Math.round(v / 0.01);
const toWord = (pos) => round(pos * 0.05);
const fromWord = (v) => Math.round(v / 0.05);
const toWidth = (pos) => (pos >= WIDTH_DEFAULT_POS ? 0 : WIDTH_MIN + pos * WIDTH_STEP);
const fromWidth = (v) => (v > 0 ? Math.min(WIDTH_DEFAULT_POS - 1, Math.max(0, Math.round((v - WIDTH_MIN) / WIDTH_STEP))) : WIDTH_DEFAULT_POS);

function readControls() {
  return {
    scale: Number($('scale').value),
    lineHeight: toLineHeight(Number($('line-height').value)),
    letterSpacing: toLetter(Number($('letter-spacing').value)),
    wordSpacing: toWord(Number($('word-spacing').value)),
    width: toWidth(Number($('width').value)),
    font: $('font').value,
  };
}

function setOut(id, text, isDef) {
  const out = $(id);
  out.textContent = text;
  out.classList.toggle('is-default', !!isDef);
}

function renderControls() {
  $('scale').value = state.scale;
  $('line-height').value = fromLineHeight(state.lineHeight);
  $('letter-spacing').value = fromLetter(state.letterSpacing);
  $('word-spacing').value = fromWord(state.wordSpacing);
  $('width').value = fromWidth(state.width);
  $('font').value = state.font;
  renderLabels();
}

function renderLabels() {
  setOut('scale-out', `${state.scale}%`, state.scale === 100);
  setOut('line-height-out', state.lineHeight ? state.lineHeight.toFixed(1) : 'Default', !state.lineHeight);
  setOut('letter-spacing-out', state.letterSpacing ? `${state.letterSpacing.toFixed(2)} em` : 'Default', !state.letterSpacing);
  setOut('word-spacing-out', state.wordSpacing ? `${state.wordSpacing.toFixed(2)} em` : 'Default', !state.wordSpacing);
  setOut('width-out', state.width ? `${state.width} px` : 'Default', !state.width);
}

function renderBadge(saved) {
  const badge = $('saved-badge');
  badge.textContent = saved ? 'Saved for this site' : 'Site default';
  badge.className = saved ? 'eg-badge eg-badge-ok' : 'eg-badge eg-badge-muted';
}

// ---- talking to the page
async function inject() {
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/customizer.js'] });
}
async function callPage(method, arg) {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (m, a) => (window.__egPageCustomizer ? window.__egPageCustomizer[m](a) : null),
    args: [method, arg ?? null],
  });
  return res?.result ?? null;
}

let applyQueued = false;
let applying = Promise.resolve();
/** Applies the current state to the page, at most once per frame while a slider moves. */
function queueApply() {
  if (!canRun || applyQueued) return;
  applyQueued = true;
  requestAnimationFrame(() => {
    applyQueued = false;
    const snapshot = { ...state };
    applying = applying.then(() => callPage('apply', snapshot)).catch((err) => {
      console.warn('Editgoo: could not update the page', err);
      EG.toast('Could not change this page. Reload it and try again.', 'error');
    });
  });
}

const saveSoon = EG.debounce(save, 250);
async function save() {
  if (!host) return;
  if (isDefault(state)) await chrome.storage.local.remove(siteKey(host));
  else await chrome.storage.local.set({ [siteKey(host)]: { ...state, updated: Date.now() } });
  renderBadge(!isDefault(state));
  renderSavedList();
}

function onControlInput() {
  state = readControls();
  renderLabels();
  queueApply();
  saveSoon();
}

// ---- saved sites list
async function renderSavedList() {
  const all = await chrome.storage.local.get(null);
  const entries = Object.entries(all).filter(([k]) => k.startsWith('site:')).sort((a, b) => (b[1].updated || 0) - (a[1].updated || 0));
  $('saved-count').textContent = String(entries.length);
  const list = $('saved-list');
  list.replaceChildren();
  if (!entries.length) {
    list.append(EG.el('div', { class: 'eg-list-item eg-muted' }, 'No saved sites yet.'));
    return;
  }
  for (const [key, value] of entries) {
    const site = key.slice(5);
    const summary = [value.scale !== 100 ? `${value.scale}%` : '', value.width ? `${value.width}px` : '', value.font && value.font !== 'default' ? value.font : ''].filter(Boolean).join(' · ') || 'custom';
    list.append(EG.el('div', { class: 'eg-list-item' },
      EG.el('span', { class: 'eg-grow eg-truncate', title: site }, site),
      EG.el('span', { class: 'meta' }, summary),
      EG.el('button', {
        class: 'eg-icon-btn', type: 'button', title: `Remove saved settings for ${site}`, 'aria-label': `Remove saved settings for ${site}`,
        onclick: async () => {
          await chrome.storage.local.remove(key);
          if (site === host) { state = { ...DEFAULTS }; renderControls(); renderBadge(false); if (canRun) await callPage('reset'); }
          renderSavedList();
        },
      }, trashIcon())));
  }
}

function trashIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2']) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

// ---- automatic apply (optional host permissions)
async function renderAccess() {
  const all = await SiteAccess.hasAll();
  const isWeb = /^https?:/i.test(tab?.url || '');
  const site = isWeb ? await SiteAccess.has(tab.url) : false;
  $('auto-all').checked = all;
  $('auto-site').checked = all || site;
  $('auto-site').disabled = all || !isWeb || !canRun;
  $('auto-all').disabled = !canRun && !all;
  const hint = $('auto-hint');
  if (all) hint.textContent = 'Saved settings are applied automatically on every website you customised.';
  else if (site) hint.textContent = `Saved settings are applied automatically when you open ${host}.`;
  else if (!isWeb && canRun) hint.textContent = 'Automatic apply works on http and https pages.';
  else hint.textContent = 'Changes are saved for this site. Without automatic apply, they come back when you open this popup.';
}

$('auto-site').addEventListener('change', async (event) => {
  const box = event.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.request(tab.url); } catch (err) { console.warn(err); }
    if (granted) EG.toast(`Automatic apply is on for ${host}`, 'ok');
    else EG.toast('Permission was not granted.', 'error');
  } else {
    await SiteAccess.revoke(tab.url);
    EG.toast(`Automatic apply is off for ${host}`);
  }
  renderAccess();
});

$('auto-all').addEventListener('change', async (event) => {
  const box = event.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.requestAll(); } catch (err) { console.warn(err); }
    if (granted) EG.toast('Automatic apply is on for all saved sites', 'ok');
    else EG.toast('Permission was not granted.', 'error');
  } else {
    await SiteAccess.revokeAll();
    EG.toast('Automatic apply is off for all websites');
  }
  renderAccess();
});

// ---- resets
$('reset-site').addEventListener('click', async () => {
  state = { ...DEFAULTS };
  renderControls();
  await chrome.storage.local.remove(siteKey(host));
  if (canRun) await callPage('reset');
  renderBadge(false);
  renderSavedList();
  EG.toast(`${host} is back to its own style`, 'ok');
});

let confirmTimer = 0;
$('reset-all').addEventListener('click', async (event) => {
  const btn = event.currentTarget;
  if (!btn.classList.contains('confirm')) {
    btn.classList.add('confirm');
    btn.textContent = 'Click again to confirm';
    confirmTimer = setTimeout(() => { btn.classList.remove('confirm'); btn.textContent = 'Reset all sites'; }, 4000);
    return;
  }
  clearTimeout(confirmTimer);
  btn.classList.remove('confirm');
  btn.textContent = 'Reset all sites';
  const all = await chrome.storage.local.get(null);
  await chrome.storage.local.remove(Object.keys(all).filter((k) => k.startsWith('site:')));
  state = { ...DEFAULTS };
  renderControls();
  if (canRun) await callPage('reset');
  renderBadge(false);
  renderSavedList();
  EG.toast('All saved sites were reset', 'ok');
});

for (const id of ['scale', 'line-height', 'letter-spacing', 'word-spacing', 'width']) $(id).addEventListener('input', onControlInput);
$('font').addEventListener('change', onControlInput);

// ---- start
(async () => {
  tab = await EG.activeTab();
  canRun = !!tab && EG.canScript(tab.url);
  if (!canRun) {
    document.body.classList.add('is-restricted');
    $('restricted').hidden = false;
    $('host').textContent = tab?.url ? (EG.hostname(tab.url) || 'This page') : 'This page';
    for (const el of document.querySelectorAll('#controls input, #controls select, #reset-site')) el.disabled = true;
    await renderAccess();
    await renderSavedList();
    return;
  }
  const u = new URL(tab.url);
  host = u.hostname || u.protocol.replace(':', '');
  $('host').textContent = host;
  $('host').title = host;
  $('auto-host').textContent = host;

  const saved = (await chrome.storage.local.get(siteKey(host)))[siteKey(host)];
  let pageStatus = null;
  try {
    await inject();
    pageStatus = await callPage('status');
  } catch (err) {
    console.warn('Editgoo: cannot reach this page', err);
    canRun = false;
    document.body.classList.add('is-restricted');
    $('restricted').hidden = false;
    $('restricted').textContent = 'This page cannot be changed (it may still be loading or be protected by the browser). Reload it and try again.';
  }
  if (pageStatus?.applied) state = { ...DEFAULTS, ...pageStatus.settings };
  else if (saved) {
    state = { ...DEFAULTS, ...saved };
    if (canRun) await callPage('apply', state); // re-apply saved settings when the user opens the popup
  }
  for (const k of Object.keys(state)) if (!(k in DEFAULTS)) delete state[k];
  renderControls();
  renderBadge(!!saved);
  await renderAccess();
  await renderSavedList();
})();
