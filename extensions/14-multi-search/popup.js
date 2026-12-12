'use strict';
/* Multi Search popup: pick sites, type a query, open one tab per site (the service worker opens them).
   "Sites & settings" adds/edits/deletes sites (address template with %s), groups and opening options. */

const $ = (sel) => document.querySelector(sel);
let state = null; // { engines, selected, groups, settings }
let editingId = '';

const PALETTE = ['#f04457', '#2563eb', '#16a34a', '#9333ea', '#ea580c', '#0891b2', '#be185d', '#4d7c0f', '#b45309', '#475569'];
const PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>';
const TRASH = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';

function svg(markup) {
  const tpl = document.createElement('template');
  tpl.innerHTML = markup; // static markup defined in this file
  return tpl.content.firstChild;
}
const colorFor = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
const hostOf = (template) => { try { return new URL(String(template).replace(/%s/g, 'x')).hostname.replace(/^www\./, ''); } catch { return ''; } };
const categoryOf = (e) => (MS.CATEGORIES.includes(e.category) ? e.category : 'Custom');
const orderedSelection = () => state.engines.filter((e) => state.selected.includes(e.id)).map((e) => e.id);
const avatar = (e) => EG.el('span', { class: 'avatar', style: { background: colorFor(e.id) }, 'aria-hidden': 'true' },
  (String(e.name).match(/[\p{L}\p{N}]/u)?.[0] || '?').toUpperCase());

/** A delete button that needs a second click within 3 s. */
function armedButton(label, action, { iconOnly = true, text = '' } = {}) {
  const idle = () => (iconOnly ? svg(TRASH) : text);
  const btn = EG.el('button', { type: 'button', class: iconOnly ? 'eg-icon-btn delete' : 'eg-btn eg-btn-sm eg-btn-danger', title: label, 'aria-label': label }, idle());
  let timer = 0;
  btn.addEventListener('click', () => {
    if (btn.classList.contains('armed')) { clearTimeout(timer); action(); return; }
    btn.classList.add('armed');
    btn.replaceChildren(iconOnly ? 'Delete?' : 'Click again to confirm');
    btn.setAttribute('aria-label', `Confirm: ${label}`);
    timer = setTimeout(() => { btn.classList.remove('armed'); btn.replaceChildren(idle()); btn.setAttribute('aria-label', label); }, 3000);
  });
  return btn;
}

// ------------------------------------------------------------------ search panel
function renderSelectionInfo() {
  const sel = new Set(state.selected);
  const groups = state.groups.filter((g) => g.engineIds.length);
  $('#groups').hidden = !groups.length;
  $('#groups').replaceChildren(...groups.map((g) => {
    const same = g.engineIds.length === sel.size && g.engineIds.every((id) => sel.has(id));
    const names = g.engineIds.map((id) => state.engines.find((e) => e.id === id)?.name).filter(Boolean).join(', ');
    return EG.el('button', { type: 'button', class: 'group-chip', 'aria-pressed': String(same), dataset: { group: g.id }, title: names, onclick: () => applySelection(g.engineIds) },
      g.name, EG.el('span', { class: 'n' }, g.engineIds.length));
  }));
  const n = sel.size;
  $('#sel-count').textContent = n ? `${n} site${n === 1 ? '' : 's'} selected` : 'No sites selected';
  $('#select-none').hidden = !n;
}

function renderEngineList() {
  const sel = new Set(state.selected);
  const nodes = [];
  for (const cat of MS.CATEGORIES) {
    const items = state.engines.filter((e) => categoryOf(e) === cat);
    if (!items.length) continue;
    const group = EG.el('div', { class: 'cat-group', role: 'group', 'aria-label': cat }, EG.el('div', { class: 'cat-title' }, cat));
    nodes.push(group);
    for (const e of items) {
      group.append(EG.el('label', { class: 'engine-row', title: e.url },
        EG.el('input', { type: 'checkbox', dataset: { id: e.id }, checked: sel.has(e.id), onchange: (ev) => toggleEngine(e.id, ev.target.checked) }),
        avatar(e), EG.el('span', { class: 'engine-name' }, e.name), EG.el('span', { class: 'engine-host' }, hostOf(e.url))));
    }
  }
  $('#engine-list').replaceChildren(...(nodes.length ? nodes : [EG.el('div', { class: 'empty-small' }, 'No sites yet. Add one under “Sites & settings”.')]));
}

async function toggleEngine(id, on) {
  state.selected = on ? [...new Set([...state.selected, id])] : state.selected.filter((x) => x !== id);
  state.selected = orderedSelection();
  renderSelectionInfo();
  await MS.save({ selected: state.selected });
}

async function applySelection(ids) {
  state.selected = state.engines.filter((e) => ids.includes(e.id)).map((e) => e.id);
  for (const box of document.querySelectorAll('#engine-list input[type=checkbox]')) box.checked = state.selected.includes(box.dataset.id);
  renderSelectionInfo();
  await MS.save({ selected: state.selected });
}

async function runSearch(confirmed = false) {
  const query = $('#query').value.trim();
  if (!query) { EG.toast('Type what you want to search for.', 'error'); $('#query').focus(); return; }
  const ids = orderedSelection();
  if (!ids.length) { EG.toast('Choose at least one site below.', 'error'); return; }
  if (!confirmed && ids.length > state.settings.confirmOver) {
    $('#confirm-text').textContent = `This opens ${ids.length} tabs at once. Continue?`;
    $('#confirm-yes').textContent = `Open ${ids.length} tabs`;
    $('#confirm').hidden = false;
    $('#confirm-yes').focus();
    return;
  }
  $('#confirm').hidden = true;
  chrome.storage.session.set({ lastQuery: query }).catch(() => {});
  const result = await chrome.runtime.sendMessage({ type: 'ms-open', query, ids, confirmed: true });
  if (result?.opened) window.close();
  else EG.toast('Could not open the results. Check the site addresses under “Sites & settings”.', 'error', 4000);
}

// ------------------------------------------------------------------ manage panel
function renderManage() {
  $('#site-count').textContent = state.engines.length;
  $('#manage-list').replaceChildren(...(state.engines.length ? state.engines.map((e) => EG.el('div', { class: 'eg-list-item', dataset: { id: e.id } },
    avatar(e),
    EG.el('span', { class: 'item-main' }, EG.el('span', { class: 'eg-truncate engine-name' }, e.name), EG.el('span', { class: 'eg-truncate', title: e.url }, e.url)),
    EG.el('span', { class: 'item-actions' },
      EG.el('button', { type: 'button', class: 'eg-icon-btn edit', title: `Edit ${e.name}`, 'aria-label': `Edit ${e.name}`, onclick: () => startEdit(e.id) }, svg(PENCIL)),
      armedButton(`Delete ${e.name}`, () => deleteEngine(e.id))))) : [EG.el('div', { class: 'empty-small' }, 'No sites.')]));

  $('#group-list').replaceChildren(...(state.groups.length ? state.groups.map((g) => EG.el('div', { class: 'eg-list-item', dataset: { group: g.id } },
    EG.el('span', { class: 'item-main' }, EG.el('span', { class: 'eg-truncate engine-name' }, g.name),
      EG.el('span', { class: 'eg-truncate' }, g.engineIds.map((id) => state.engines.find((e) => e.id === id)?.name).filter(Boolean).join(', ') || 'No sites')),
    EG.el('span', { class: 'item-actions' }, armedButton(`Delete group ${g.name}`, () => deleteGroup(g.id))))) : [EG.el('div', { class: 'empty-small' }, 'No groups. Select sites on the Search tab and click “Save as group”.')]));

  for (const radio of document.querySelectorAll('input[name=open-mode]')) radio.checked = radio.value === state.settings.openMode;
  $('#confirm-over').value = state.settings.confirmOver;
}

function renderAll() {
  renderSelectionInfo();
  renderEngineList();
  renderManage();
}

function showFormError(message) {
  $('#engine-error').textContent = message;
  $('#engine-error').hidden = !message;
}

function resetForm() {
  editingId = '';
  $('#engine-form').reset();
  $('#engine-category').value = 'Custom';
  $('#form-title').textContent = 'Add a site';
  $('#engine-save').textContent = 'Add site';
  $('#engine-cancel').hidden = true;
  showFormError('');
}

function startEdit(id) {
  const e = state.engines.find((x) => x.id === id);
  if (!e) return;
  editingId = id;
  $('#engine-name').value = e.name;
  $('#engine-url').value = e.url;
  $('#engine-category').value = categoryOf(e);
  $('#form-title').textContent = `Edit ${e.name}`;
  $('#engine-save').textContent = 'Save changes';
  $('#engine-cancel').hidden = false;
  showFormError('');
  $('#engine-form').scrollIntoView({ block: 'start' });
  $('#engine-name').focus();
}

async function saveEngine(event) {
  event.preventDefault();
  const name = $('#engine-name').value.trim();
  const url = $('#engine-url').value.trim();
  const category = $('#engine-category').value;
  const error = MS.validateName(name, state.engines, editingId) || MS.validateTemplate(url);
  if (error) { showFormError(error); return; }
  const wasEditing = !!editingId;
  if (wasEditing) {
    Object.assign(state.engines.find((e) => e.id === editingId), { name, url, category });
  } else {
    const engine = { id: MS.newId(), name, url, category };
    state.engines.push(engine);
    state.selected = orderedSelection().concat(engine.id);
    state.selected = orderedSelection();
  }
  await MS.save({ engines: state.engines, selected: state.selected });
  resetForm();
  renderAll();
  EG.toast(wasEditing ? 'Site updated' : 'Site added and selected', 'ok');
}

async function deleteEngine(id) {
  state.engines = state.engines.filter((e) => e.id !== id);
  state.selected = state.selected.filter((x) => x !== id);
  state.groups = state.groups.map((g) => ({ ...g, engineIds: g.engineIds.filter((x) => x !== id) }));
  if (editingId === id) resetForm();
  await MS.save({ engines: state.engines, selected: state.selected, groups: state.groups });
  renderAll();
  EG.toast('Site deleted');
}

async function deleteGroup(id) {
  state.groups = state.groups.filter((g) => g.id !== id);
  await MS.save({ groups: state.groups });
  renderAll();
  EG.toast('Group deleted');
}

async function saveGroup(event) {
  event.preventDefault();
  const name = $('#group-name').value.trim().slice(0, 30);
  if (!name) { EG.toast('Give the group a name.', 'error'); return; }
  const ids = orderedSelection();
  if (!ids.length) { EG.toast('Select some sites first.', 'error'); return; }
  const existing = state.groups.find((g) => g.name.toLowerCase() === name.toLowerCase());
  if (existing) existing.engineIds = ids;
  else state.groups.push({ id: MS.newId('g'), name, engineIds: ids });
  await MS.save({ groups: state.groups });
  $('#save-group-form').hidden = true;
  $('#group-name').value = '';
  renderAll();
  EG.toast(existing ? `Group “${name}” updated` : `Group “${name}” saved`, 'ok');
}

// ------------------------------------------------------------------ events
$('#search-form').addEventListener('submit', (event) => { event.preventDefault(); runSearch(false); });
$('#confirm-yes').addEventListener('click', () => runSearch(true));
$('#confirm-no').addEventListener('click', () => { $('#confirm').hidden = true; $('#query').focus(); });
$('#select-none').addEventListener('click', () => applySelection([]));
$('#save-group-btn').addEventListener('click', () => {
  $('#save-group-form').hidden = !$('#save-group-form').hidden;
  if (!$('#save-group-form').hidden) $('#group-name').focus();
});
$('#save-group-cancel').addEventListener('click', () => { $('#save-group-form').hidden = true; });
$('#save-group-form').addEventListener('submit', saveGroup);
$('#engine-form').addEventListener('submit', saveEngine);
$('#engine-cancel').addEventListener('click', resetForm);
for (const radio of document.querySelectorAll('input[name=open-mode]')) {
  radio.addEventListener('change', async () => {
    state.settings.openMode = radio.value;
    await MS.save({ settings: state.settings });
    EG.toast('Saved', 'ok', 1200);
  });
}
$('#confirm-over').addEventListener('change', async () => {
  const value = Math.min(MS.HARD_LIMIT, Math.max(1, Math.round(Number($('#confirm-over').value) || 10)));
  $('#confirm-over').value = value;
  state.settings.confirmOver = value;
  await MS.save({ settings: state.settings });
  EG.toast('Saved', 'ok', 1200);
});
$('#restore').replaceWith(armedButton('Restore default sites', async () => {
  state.engines = MS.restoreDefaults(state.engines);
  await MS.save({ engines: state.engines });
  renderAll();
  EG.toast('Default sites restored', 'ok');
}, { iconOnly: false, text: 'Restore default sites' }));
document.querySelector('.restore-row .eg-btn').id = 'restore';

(async function init() {
  state = await MS.load();
  $('#engine-category').replaceChildren(...MS.CATEGORIES.map((c) => EG.el('option', { value: c }, c)));
  $('#engine-category').value = 'Custom';
  EG.tabs(document.querySelector('.eg-tabs'), (name) => { if (name === 'search') $('#query').focus(); });
  renderAll();
  const { lastQuery } = await chrome.storage.session.get('lastQuery').catch(() => ({}));
  if (lastQuery) { $('#query').value = lastQuery; $('#query').select(); }
  $('#query').focus();
})();
