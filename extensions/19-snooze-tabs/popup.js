'use strict';
// Editgoo Snooze Tabs – popup: snooze the current tab, list/edit snoozed tabs, settings.
const { $, el } = EG;

const SVG_NS = 'http://www.w3.org/2000/svg';
const PATHS = { // Lucide icons (ISC)
  open: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
  edit: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'],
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

let current = null;
let settings = { ...Snooze.DEFAULTS };
let editing = null; // id of the snoozed item being edited
let showView;

function favicon(url, iconUrl) {
  const letter = (EG.hostname(url).replace(/^www\./, '')[0] || '•').toUpperCase();
  const fallback = el('span', { class: 'fav fav-letter', 'aria-hidden': 'true' }, letter);
  if (!Snooze.safeIcon(iconUrl)) return fallback;
  const img = el('img', { class: 'fav', src: iconUrl, alt: '', width: 16, height: 16 });
  img.addEventListener('error', () => img.replaceWith(fallback), { once: true });
  return img;
}

// ---------------------------------------------------------------- snooze the current tab
function renderCurrent() {
  const ok = !!current && Snooze.isSnoozable(current.url);
  $('#current-title').textContent = current?.title || current?.url || 'No tab';
  $('#current-host').textContent = ok ? EG.hostname(current.url) : (current?.url || '');
  $('#current-fav').replaceWith(Object.assign(favicon(current?.url || '', current?.favIconUrl), { id: 'current-fav' }));
  $('#not-snoozable').hidden = ok;
  for (const btn of EG.$$('#presets button, #custom-go')) btn.disabled = !ok;
  $('#custom-time').disabled = !ok;
}

function renderPresets() {
  const box = $('#presets');
  box.replaceChildren();
  const now = Date.now();
  for (const p of Snooze.presets(new Date(now), settings)) {
    const btn = el('button', { type: 'button', class: 'preset', dataset: { preset: p.id }, title: new Date(p.when).toLocaleString() },
      el('b', {}, p.label), el('span', {}, Snooze.formatWhen(p.when, now)));
    btn.addEventListener('click', () => snooze(p.when));
    box.append(btn);
  }
  const input = $('#custom-time');
  input.min = Snooze.toInputValue(now + 60e3);
  if (!input.value) input.value = Snooze.toInputValue(Snooze.at(new Date(now), settings.morning, 1).getTime());
}

async function snooze(wakeAt) {
  if (!current || !Snooze.isSnoozable(current.url)) return;
  if (!(wakeAt > Date.now() + Snooze.MIN_DELAY)) { EG.toast('Pick a time in the future.', 'error'); return; }
  for (const btn of EG.$$('#presets button, #custom-go')) btn.disabled = true;
  // The service worker saves the tab and closes it; this popup closes with the tab.
  const res = await chrome.runtime.sendMessage({
    type: 'snooze',
    tab: { id: current.id, windowId: current.windowId, url: current.url, title: current.title, favIconUrl: current.favIconUrl },
    wakeAt,
  }).catch((err) => ({ ok: false, error: err.message }));
  if (!res?.ok) {
    EG.toast(res?.error || 'The tab could not be snoozed.', 'error');
    renderCurrent();
  }
}

$('#custom-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const when = Snooze.fromInputValue($('#custom-time').value);
  if (!Number.isFinite(when)) { EG.toast('Pick a date and time.', 'error'); return; }
  snooze(when);
});

// ---------------------------------------------------------------- snoozed list
async function renderList() {
  const items = await Snooze.getItems();
  const list = $('#snoozed');
  list.replaceChildren();
  const now = Date.now();
  for (const item of items) {
    const row = el('div', { class: 'eg-list-item snoozed-row', dataset: { id: item.id } });
    const text = el('div', { class: 'row-text' },
      el('div', { class: 'row-title eg-truncate', title: item.url }, item.title || item.url),
      el('div', { class: 'row-meta' }, `${Snooze.formatWhen(item.wakeAt, now)} · ${Snooze.relative(item.wakeAt, now)}`));
    const actions = el('div', { class: 'row-actions' },
      el('button', { type: 'button', class: 'eg-icon-btn act-open', title: 'Reopen now', 'aria-label': `Reopen "${item.title}" now`, onclick: () => reopenNow(item) }, icon('open')),
      el('button', { type: 'button', class: 'eg-icon-btn act-edit', title: 'Change time', 'aria-label': `Change when "${item.title}" reopens`, onclick: () => { editing = editing === item.id ? null : item.id; renderList(); } }, icon('edit')),
      el('button', { type: 'button', class: 'eg-icon-btn act-delete', title: 'Delete', 'aria-label': `Delete "${item.title}"`, onclick: () => removeItem(item) }, icon('trash')));
    row.append(favicon(item.url, item.favIconUrl), text, actions);
    list.append(row);
    if (editing === item.id) list.append(editRow(item));
  }
  list.hidden = !items.length;
  $('#snoozed-empty').hidden = !!items.length;
  $('#count').hidden = !items.length;
  $('#count').textContent = String(items.length);
}

function editRow(item) {
  const input = el('input', { class: 'eg-input eg-grow', type: 'datetime-local', 'aria-label': 'New time', min: Snooze.toInputValue(Date.now() + 60e3) });
  input.value = Snooze.toInputValue(item.wakeAt);
  const form = el('form', { class: 'eg-list-item edit-row' }, input,
    el('button', { type: 'submit', class: 'eg-btn eg-btn-sm eg-btn-primary' }, 'Save'),
    el('button', { type: 'button', class: 'eg-btn eg-btn-sm', onclick: () => { editing = null; renderList(); } }, 'Cancel'));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await Snooze.reschedule(item.id, Snooze.fromInputValue(input.value));
      editing = null;
      EG.toast('New time saved', 'ok');
    } catch (err) {
      EG.toast(err.message, 'error');
    }
    renderList();
  });
  setTimeout(() => input.focus(), 0);
  return form;
}

async function reopenNow(item) {
  await Snooze.remove(item.id);
  await chrome.tabs.create({ url: item.url, active: true }); // this popup closes when the new tab opens
}

async function removeItem(item) {
  await Snooze.remove(item.id);
  EG.toast('Snoozed tab deleted');
  renderList();
}

// ---------------------------------------------------------------- settings
function renderSettings() {
  $('#set-morning').value = settings.morning;
  $('#set-evening').value = settings.evening;
  $('#set-later').value = String(settings.laterHours);
  $('#set-notify').checked = !!settings.notify;
}
async function saveSetting(patch) {
  settings = await Snooze.saveSettings(patch);
  renderPresets();
}
$('#set-morning').addEventListener('change', (e) => e.target.value && saveSetting({ morning: e.target.value }));
$('#set-evening').addEventListener('change', (e) => e.target.value && saveSetting({ evening: e.target.value }));
$('#set-later').addEventListener('change', (e) => saveSetting({ laterHours: Number(e.target.value) || 3 }));
$('#set-notify').addEventListener('change', (e) => saveSetting({ notify: e.target.checked }));

chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.snoozed) renderList(); });

(async () => {
  showView = EG.tabs($('#views'));
  settings = await Snooze.getSettings();
  current = await EG.activeTab();
  renderSettings();
  renderPresets();
  renderCurrent();
  await renderList();
  // On pages that cannot be snoozed, start on the list instead.
  if (!(current && Snooze.isSnoozable(current.url)) && (await Snooze.getItems()).length) showView('list');
})();
