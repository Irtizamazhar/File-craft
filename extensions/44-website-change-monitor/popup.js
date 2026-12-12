'use strict';
/* Website Change Monitor popup: watch the current page or a picked section, list watches. */
const M = self.Monitor;
const $ = (sel) => document.querySelector(sel);
const el = EG.el;
const ICON = {
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
};
const state = { tab: null, pick: null };
const originPattern = (url) => { const u = new URL(url); return `${u.protocol}//${u.hostname}/*`; };

function status(text, kind = '') {
  const box = $('#status');
  box.className = `eg-notice${kind ? ` eg-notice-${kind}` : ''}`;
  box.textContent = text;
  box.hidden = !text;
}

/** Save through the worker, then ask for access to the site (both start inside the click: the gesture is kept). */
function startWatching(selector, sectionLabel) {
  const tab = state.tab;
  const watch = { url: tab.url, title: tab.title || EG.hostname(tab.url), selector, sectionLabel, intervalMin: Number($('#interval').value), useLogin: $('#login').checked };
  const saved = chrome.runtime.sendMessage({ type: 'add', watch });
  chrome.permissions.request({ origins: [originPattern(tab.url)] }).then(async (granted) => {
    await saved;
    if (selector) await clearPick();
    EG.toast(granted ? `Watching. Checks every ${M.INTERVALS[watch.intervalMin]}.` : 'Saved. Checks need access to this site.', granted ? 'ok' : 'info', 3000);
    await renderList();
  });
}

async function clearPick() {
  const { picks = {} } = await chrome.storage.session.get('picks');
  delete picks[state.tab.id];
  await chrome.storage.session.set({ picks });
  state.pick = null;
  renderHere();
}

function renderHere() {
  const tab = state.tab;
  if (!tab || !/^https?:/i.test(tab.url || '') || !EG.canScript(tab.url)) {
    status('Open a web page (http or https) to watch it for changes.');
    return;
  }
  $('#here').hidden = false;
  $('#here-title').textContent = tab.title || tab.url;
  $('#here-title').title = tab.url;
  const p = state.pick;
  $('#picked').hidden = !p;
  $('#watch-section').hidden = !p;
  if (p) {
    $('#picked-preview').textContent = p.preview;
    $('#picked-sel').textContent = p.selector;
  }
}

function iconButton(kind, label, onClick) {
  const b = el('button', { class: `eg-icon-btn ${kind}`, type: 'button', title: label, 'aria-label': label });
  b.innerHTML = ICON[kind]; // static, trusted SVG
  b.addEventListener('click', onClick);
  return b;
}

function watchNode(w, needsAccess) {
  const badge = w.unseen
    ? el('span', { class: 'eg-badge' }, `${w.unseen} new change${w.unseen === 1 ? '' : 's'}`)
    : el('span', { class: `eg-badge ${w.status === 'ok' ? 'eg-badge-ok' : w.status === 'no-access' || w.status === 'new' ? 'eg-badge-warn' : w.status === 'changed' ? 'eg-badge-ok' : 'eg-badge-muted'}` },
      { ok: 'Watching', new: 'Waiting', 'no-access': 'No access', error: 'Error', empty: 'Not found', changed: 'Watching' }[w.status] || w.status);
  const info = needsAccess ? 'Needs access to this site before it can be checked.'
    : w.status === 'error' || w.status === 'empty' || w.status === 'no-access'
    ? w.statusText
    : `${w.lastCheck ? `Checked ${EG.fmtDate(w.lastCheck)}` : 'Not checked yet'} · every ${M.INTERVALS[w.intervalMin]}`;
  const statusLine = el('div', { class: `watch-status ${needsAccess ? 'no-access' : w.status}` }, info);
  if (needsAccess) {
    const allow = el('button', { class: 'eg-btn eg-btn-sm', type: 'button' }, 'Allow');
    allow.addEventListener('click', () => chrome.permissions.request({ origins: [originPattern(w.url)] }).then((ok) => ok && EG.toast('Allowed. Checking now…', 'ok')));
    statusLine.append(' ', allow);
  }
  const changes = (w.history || []).length;
  return el('div', { class: `watch status-${w.status}`, dataset: { id: w.id } },
    el('div', { class: 'watch-top' },
      el('a', { class: 'watch-title', href: w.url, target: '_blank', rel: 'noopener noreferrer', title: w.url }, w.title),
      iconButton('refresh', 'Check now', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        const res = await chrome.runtime.sendMessage({ type: 'check', id: w.id });
        btn.disabled = false;
        if (res && !res.error) EG.toast(res.status === 'changed' ? 'Change found' : res.statusText || 'Checked', res.status === 'error' || res.status === 'empty' ? 'error' : 'ok', 3000);
      }),
      iconButton('trash', 'Stop watching', () => chrome.runtime.sendMessage({ type: 'remove', id: w.id }))),
    el('div', { class: 'watch-mid' },
      badge,
      el('span', { class: 'watch-what eg-truncate', title: w.selector || 'Whole page' }, w.selector ? `Section: ${w.sectionLabel || w.selector}` : 'Whole page'),
      w.useLogin ? el('span', { class: 'eg-badge eg-badge-muted' }, 'with login') : null),
    statusLine,
    changes ? el('a', { class: 'view', href: chrome.runtime.getURL(`pages/diff.html?id=${encodeURIComponent(w.id)}`), target: '_blank' }, `View changes (${changes})`) : null);
}

async function renderList() {
  const watches = (await chrome.storage.local.get('watches')).watches || [];
  const sorted = [...watches].sort((a, b) => (b.unseen || 0) - (a.unseen || 0) || (b.created || 0) - (a.created || 0));
  const needs = await Promise.all(sorted.map((w) => (w.status === 'new' || w.status === 'no-access')
    && chrome.permissions.contains({ origins: [originPattern(w.url)] }).then((ok) => !ok)));
  $('#list').replaceChildren(...sorted.map((w, i) => watchNode(w, !!needs[i])));
  $('#list').hidden = !sorted.length;
  $('#empty').hidden = !!sorted.length;
  $('#count').textContent = sorted.length ? `(${sorted.length})` : '';
}

$('#watch-page').addEventListener('click', () => startWatching('', ''));
$('#watch-section').addEventListener('click', () => { if (state.pick) startWatching(state.pick.selector, state.pick.label); });
$('#pick').addEventListener('click', async () => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: state.tab.id }, files: ['js/monitor.js', 'content/picker.js'] });
    window.close(); // the user now clicks on the page; reopen the popup afterwards
  } catch (err) {
    status(`Could not start picking on this page: ${err.message || err}`, 'error');
  }
});
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.watches) renderList(); });

(async () => {
  state.tab = await EG.activeTab();
  if (state.tab) {
    const { picks = {} } = await chrome.storage.session.get('picks');
    const p = picks[state.tab.id];
    if (p && p.url === state.tab.url) state.pick = p;
  }
  renderHere();
  await renderList();
})();
