'use strict';
// Editgoo Tab Manager – UI shared by the toolbar popup (popup.html) and the full-page manager (pages/manager.html).
const { $, $$, el } = EG;
const IS_PAGE = document.body.classList.contains('eg-page');
const OWN_PREFIX = chrome.runtime.getURL('');

// ---------------------------------------------------------------- icons (Lucide, ISC)
const SVG_NS = 'http://www.w3.org/2000/svg';
const PATHS = {
  close: ['M18 6 6 18', 'm6 6 12 12'],
  save: ['M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7', 'M7 3v4a1 1 0 0 0 1 1h7'],
  ungroup: ['M6 4h6a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M12 14h6a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z'],
  pin: ['M12 17v5', 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z'],
  trash: ['M10 11v6', 'M14 11v6', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M3 6h18', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
};
function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  for (const d of PATHS[name]) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}
// CSS custom properties cannot be set through EG.el's style object.
const tint = (node, color) => { if (color) node.style.setProperty('--group', color); return node; };
const iconBtn = (name, label, onclick, cls = '') => el('button', { type: 'button', class: `eg-icon-btn ${cls}`, title: label, 'aria-label': label, onclick }, icon(name));

// ---------------------------------------------------------------- state
const state = {
  tabs: [],
  groups: new Map(),
  currentWindowId: null,
  query: '',
  sort: 'index',
  selected: new Set(),
  confirmDomain: null,
  sets: [],
};

async function send(type, extra = {}) {
  const res = await chrome.runtime.sendMessage({ type, ...extra });
  if (!res?.ok) throw new Error(res?.error || 'The action failed.');
  return res.result;
}

async function load() {
  const [tabs, groups, win, stored] = await Promise.all([
    chrome.tabs.query({}),
    chrome.tabGroups.query({}),
    chrome.windows.getCurrent(),
    chrome.storage.local.get('sets'),
  ]);
  state.tabs = tabs.filter((t) => !TabCore.tabUrl(t).startsWith(OWN_PREFIX)); // hide this manager page itself
  state.groups = new Map(groups.map((g) => [g.id, g]));
  state.currentWindowId = win.id;
  state.sets = stored.sets || [];
  const live = new Set(state.tabs.map((t) => t.id));
  for (const id of [...state.selected]) if (!live.has(id)) state.selected.delete(id);
  render();
}
const reload = EG.debounce(() => load().catch((err) => console.warn('Editgoo: reload failed', err)), 150);

function render() {
  renderTabs();
  renderDomains();
  renderSaved();
  $('#tab-count').textContent = String(state.tabs.length);
}

// ---------------------------------------------------------------- tabs view
function favicon(tab) {
  const url = tab.favIconUrl || '';
  const fallback = el('span', { class: 'fav fav-letter', 'aria-hidden': 'true' }, (TabCore.domainOf(TabCore.tabUrl(tab))[0] || '•').toUpperCase());
  if (!/^(https?:|data:image\/)/i.test(url)) return fallback;
  const img = el('img', { class: 'fav', src: url, alt: '', width: 16, height: 16 });
  img.addEventListener('error', () => img.replaceWith(fallback), { once: true });
  return img;
}

function windowLabel(windowId, numbers) {
  return windowId === state.currentWindowId ? 'This window' : `Window ${numbers.get(windowId)}`;
}

function groupHeader(group, count) {
  const color = TabCore.COLOR_HEX[group.color] || TabCore.COLOR_HEX.grey;
  return tint(el('div', { class: 'group-head', dataset: { groupId: group.id } },
    el('span', { class: 'group-dot', 'aria-hidden': 'true' }),
    el('span', { class: 'group-title eg-truncate' }, group.title || 'Unnamed group'),
    el('span', { class: 'group-count' }, String(count)),
    iconBtn('save', `Save group "${group.title || 'Unnamed group'}"`, () => saveGroup(group), 'act-save-group'),
    iconBtn('ungroup', 'Ungroup these tabs', () => ungroup(group.id), 'act-ungroup')), color);
}

function tabRow(tab) {
  const group = tab.groupId !== -1 ? state.groups.get(tab.groupId) : null;
  const box = el('input', { type: 'checkbox', class: 'pick', 'aria-label': `Select "${tab.title || TabCore.tabUrl(tab)}"` });
  box.checked = state.selected.has(tab.id);
  box.addEventListener('change', () => {
    if (box.checked) state.selected.add(tab.id); else state.selected.delete(tab.id);
    renderSelection();
  });
  const title = el('button', { type: 'button', class: 'tab-title eg-truncate', title: `Go to this tab\n${TabCore.tabUrl(tab)}` }, tab.title || TabCore.tabUrl(tab));
  title.addEventListener('click', () => focusTab(tab));
  const marks = [];
  if (tab.pinned) marks.push(el('span', { class: 'mark', title: 'Pinned' }, icon('pin')));
  if (group && state.sort !== 'index') marks.push(el('span', { class: 'mark-dot', title: `Group: ${group.title || 'Unnamed'}`, style: { background: TabCore.COLOR_HEX[group.color] || '#5f6368' } }));
  const row = el('div', {
    class: `tab-row${tab.active ? ' is-active' : ''}${group && state.sort === 'index' ? ' in-group' : ''}`,
    dataset: { tabId: tab.id },
  },
  box, favicon(tab),
  el('div', { class: 'tab-text' }, title, el('span', { class: 'tab-host eg-truncate' }, TabCore.domainOf(TabCore.tabUrl(tab)))),
  ...marks,
  iconBtn('close', `Close "${tab.title || 'tab'}"`, () => closeTabs([tab.id]), 'act-close'));
  return tint(row, group ? TabCore.COLOR_HEX[group.color] || '#5f6368' : null);
}

function renderTabs() {
  const list = $('#tab-list');
  list.replaceChildren();
  const visible = state.tabs.filter((t) => TabCore.matches(t, state.query));
  const windowIds = [...new Set(state.tabs.map((t) => t.windowId))].sort((a, b) => a - b);
  const numbers = new Map(windowIds.map((id, i) => [id, i + 1]));
  const order = [state.currentWindowId, ...windowIds.filter((id) => id !== state.currentWindowId)];
  for (const windowId of order) {
    const tabs = TabCore.sortTabs(visible.filter((t) => t.windowId === windowId), state.sort);
    if (!tabs.length) continue;
    const head = el('div', { class: 'window-head' },
      el('span', { class: 'window-title' }, windowLabel(windowId, numbers)),
      el('span', { class: 'eg-muted eg-small' }, `${tabs.length} tab${tabs.length === 1 ? '' : 's'}`),
      el('button', { type: 'button', class: 'eg-btn eg-btn-sm eg-btn-ghost act-save-window', onclick: () => saveWindow(windowId) }, icon('save'), 'Save'));
    const section = el('div', { class: 'window', dataset: { windowId } }, head);
    let lastGroup = -1;
    for (const tab of tabs) {
      if (state.sort === 'index' && tab.groupId !== -1 && tab.groupId !== lastGroup && state.groups.has(tab.groupId)) {
        section.append(groupHeader(state.groups.get(tab.groupId), tabs.filter((t) => t.groupId === tab.groupId).length));
      }
      lastGroup = tab.groupId;
      section.append(tabRow(tab));
    }
    list.append(section);
  }
  if (!list.children.length) list.append(el('div', { class: 'eg-empty' }, state.query ? `No tabs match "${state.query}".` : 'No tabs to show.'));
  $('#select-all').checked = visible.length > 0 && visible.every((t) => state.selected.has(t.id));
  renderSelection();
}

function renderSelection() {
  const n = state.selected.size;
  $('#selection').hidden = !n;
  $('#selection-count').textContent = `${n} selected`;
  if (!n) $('#group-form').hidden = true;
}

// ---------------------------------------------------------------- tab actions
async function focusTab(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
}

async function closeTabs(ids) {
  if (!ids.length) return;
  try {
    await chrome.tabs.remove(ids);
    ids.forEach((id) => state.selected.delete(id));
    EG.toast(`Closed ${ids.length} tab${ids.length === 1 ? '' : 's'}`, 'ok');
  } catch {
    EG.toast('Some tabs could not be closed.', 'error');
  }
  await load();
}

async function ungroup(groupId) {
  const ids = state.tabs.filter((t) => t.groupId === groupId).map((t) => t.id);
  if (ids.length) await chrome.tabs.ungroup(ids);
  await load();
}

async function groupSelected(title, color) {
  const ids = selectedInOrder();
  if (!ids.length) return;
  // Chrome groups tabs per window: group the selection of each window separately.
  const byWindow = new Map();
  for (const tab of state.tabs.filter((t) => ids.includes(t.id) && !t.pinned)) {
    if (!byWindow.has(tab.windowId)) byWindow.set(tab.windowId, []);
    byWindow.get(tab.windowId).push(tab.id);
  }
  if (!byWindow.size) { EG.toast('Pinned tabs cannot be grouped.', 'error'); return; }
  for (const [windowId, tabIds] of byWindow) {
    const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId } });
    await chrome.tabGroups.update(groupId, { title, color });
  }
  state.selected.clear();
  EG.toast('Group created', 'ok');
  await load();
}

function selectedInOrder() {
  return TabCore.sortTabs(state.tabs.filter((t) => state.selected.has(t.id)), 'index').map((t) => t.id);
}

async function groupByDomain() {
  const tabs = state.tabs.filter((t) => t.windowId === state.currentWindowId);
  const plan = TabCore.domainGroupPlan(tabs);
  if (!plan.length) { EG.toast('No site has two or more ungrouped tabs in this window.'); return; }
  for (const item of plan) {
    const groupId = await chrome.tabs.group({ tabIds: item.tabIds, createProperties: { windowId: state.currentWindowId } });
    await chrome.tabGroups.update(groupId, { title: item.domain, color: item.color });
  }
  EG.toast(`Created ${plan.length} group${plan.length === 1 ? '' : 's'}`, 'ok');
  await load();
}

$('#search').addEventListener('input', (e) => { state.query = e.target.value; renderTabs(); });
$('#sort').addEventListener('change', (e) => { state.sort = e.target.value; renderTabs(); });
$('#group-domain').addEventListener('click', () => groupByDomain().catch((err) => EG.toast(err.message, 'error')));
$('#select-all').addEventListener('change', (e) => {
  const visible = state.tabs.filter((t) => TabCore.matches(t, state.query));
  for (const t of visible) { if (e.target.checked) state.selected.add(t.id); else state.selected.delete(t.id); }
  renderTabs();
});
$('#sel-clear').addEventListener('click', () => { state.selected.clear(); renderTabs(); });
$('#sel-close').addEventListener('click', () => closeTabs(selectedInOrder()));
$('#sel-move').addEventListener('click', async () => {
  const ids = selectedInOrder();
  state.selected.clear();
  try { await send('moveToNewWindow', { tabIds: ids }); } catch (err) { EG.toast(err.message, 'error'); }
  await load();
});
$('#sel-group').addEventListener('click', () => {
  const form = $('#group-form');
  form.hidden = !form.hidden;
  if (!form.hidden) $('#group-name').focus();
});
$('#group-form').addEventListener('submit', (e) => {
  e.preventDefault();
  groupSelected($('#group-name').value.trim(), $('#group-color').value).catch((err) => EG.toast(err.message, 'error'));
  $('#group-name').value = '';
});

// ---------------------------------------------------------------- domains view
function renderDomains() {
  const list = $('#domain-list');
  list.replaceChildren();
  for (const [domain, tabs] of TabCore.byDomain(state.tabs)) {
    const confirming = state.confirmDomain === domain;
    const actions = confirming
      ? [el('button', { type: 'button', class: 'eg-btn eg-btn-sm eg-btn-danger act-confirm', onclick: () => closeDomain(domain) }, `Close ${tabs.length}`),
        el('button', { type: 'button', class: 'eg-btn eg-btn-sm act-cancel', onclick: () => { state.confirmDomain = null; renderDomains(); } }, 'Cancel')]
      : [el('button', { type: 'button', class: 'eg-btn eg-btn-sm act-close-domain', onclick: () => { state.confirmDomain = domain; renderDomains(); } }, 'Close all')];
    list.append(el('div', { class: 'eg-list-item domain-row', dataset: { domain } },
      el('span', { class: 'fav fav-letter', 'aria-hidden': 'true' }, (domain[0] || '•').toUpperCase()),
      el('span', { class: 'domain-name eg-truncate eg-grow' }, domain),
      el('span', { class: 'eg-badge eg-badge-muted' }, `${tabs.length} tab${tabs.length === 1 ? '' : 's'}`),
      ...actions));
  }
  if (!list.children.length) list.append(el('div', { class: 'eg-empty' }, 'No tabs open.'));
}

async function closeDomain(domain) {
  state.confirmDomain = null;
  const ids = state.tabs.filter((t) => TabCore.domainOf(TabCore.tabUrl(t)) === domain).map((t) => t.id);
  await closeTabs(ids);
}

// ---------------------------------------------------------------- saved sets
function newId() { return crypto.randomUUID(); }

async function storeSet(set) {
  const { sets = [] } = await chrome.storage.local.get('sets');
  sets.unshift(set);
  await chrome.storage.local.set({ sets });
  state.sets = sets;
  renderSaved();
}

async function saveWindow(windowId, name) {
  const tabs = TabCore.sortTabs(state.tabs.filter((t) => t.windowId === windowId), 'index');
  const data = TabCore.snapshot(tabs, state.groups, OWN_PREFIX);
  if (!data.tabs.length) { EG.toast('Nothing to save in this window.', 'error'); return; }
  await storeSet({ id: newId(), kind: 'window', name: name || `Window – ${EG.fmtDate(Date.now())}`, createdAt: Date.now(), ...data });
  EG.toast(`Saved ${data.tabs.length} tab${data.tabs.length === 1 ? '' : 's'}`, 'ok');
}

async function saveGroup(group) {
  const tabs = TabCore.sortTabs(state.tabs.filter((t) => t.groupId === group.id), 'index');
  const data = TabCore.snapshot(tabs, state.groups, OWN_PREFIX);
  await storeSet({ id: newId(), kind: 'group', name: group.title || `Group – ${EG.fmtDate(Date.now())}`, createdAt: Date.now(), ...data });
  EG.toast(`Group "${group.title || 'Unnamed'}" saved`, 'ok');
}

function renderSaved() {
  const list = $('#saved-list');
  list.replaceChildren();
  for (const set of state.sets) {
    const groups = (set.groups || []).length;
    const meta = `${set.tabs.length} tab${set.tabs.length === 1 ? '' : 's'}${groups ? ` · ${groups} group${groups === 1 ? '' : 's'}` : ''} · ${EG.fmtDate(set.createdAt)}`;
    const color = set.kind === 'group' ? TabCore.COLOR_HEX[set.groups?.[0]?.color] : null;
    list.append(el('div', { class: 'eg-list-item saved-row', dataset: { id: set.id } },
      el('span', { class: `saved-kind ${set.kind}`, style: color ? { background: color } : undefined, title: set.kind === 'group' ? 'Tab group' : 'Window' }),
      el('div', { class: 'saved-text' }, el('div', { class: 'saved-name eg-truncate' }, set.name), el('div', { class: 'eg-small eg-muted' }, meta)),
      el('button', { type: 'button', class: 'eg-btn eg-btn-sm eg-btn-primary act-restore', title: set.kind === 'group' ? 'Add these tabs to this window as a group' : 'Open these tabs in a new window', onclick: () => restore(set) }, 'Restore'),
      iconBtn('trash', `Delete "${set.name}"`, () => deleteSet(set.id), 'act-delete')));
  }
  $('#saved-empty').hidden = !!state.sets.length;
  list.hidden = !state.sets.length;
}

async function restore(set) {
  try {
    const target = set.kind === 'group' ? state.currentWindowId : 'new';
    const result = await send('restore', { id: set.id, target }); // a new window closes this popup; the worker finishes the job
    EG.toast(`Restored ${result.opened} tab${result.opened === 1 ? '' : 's'}${result.skipped ? ` (${result.skipped} could not be opened)` : ''}`, 'ok');
  } catch (err) {
    EG.toast(err.message, 'error');
  }
  await load();
}

async function deleteSet(id) {
  const { sets = [] } = await chrome.storage.local.get('sets');
  state.sets = sets.filter((s) => s.id !== id);
  await chrome.storage.local.set({ sets: state.sets });
  renderSaved();
  EG.toast('Deleted');
}

$('#save-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  await saveWindow(state.currentWindowId, $('#save-name').value.trim());
  $('#save-name').value = '';
});

// ---------------------------------------------------------------- start
const openFull = $('#open-full');
if (openFull) openFull.addEventListener('click', () => chrome.tabs.create({ url: 'pages/manager.html' }));

for (const ev of [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onMoved, chrome.tabs.onAttached, chrome.tabs.onDetached, chrome.tabGroups.onCreated, chrome.tabGroups.onUpdated, chrome.tabGroups.onRemoved]) ev.addListener(reload);
chrome.tabs.onUpdated.addListener((id, info) => { if (info.title || info.url || info.status === 'complete' || 'pinned' in info || 'groupId' in info || info.favIconUrl) reload(); });
chrome.tabs.onActivated.addListener(reload);

(async () => {
  EG.tabs($('#views'));
  for (const color of TabCore.GROUP_COLORS) $('#group-color').append(el('option', { value: color }, color[0].toUpperCase() + color.slice(1)));
  $('#group-color').value = 'blue';
  await load();
  if (IS_PAGE) $('#search').focus();
})();
