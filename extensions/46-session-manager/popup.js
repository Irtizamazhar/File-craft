'use strict';
// Editgoo Session Manager – popup: save, rename, update, delete, restore, auto-saves, export and import.
const { $, el } = EG;

const SVG_NS = 'http://www.w3.org/2000/svg';
const PATHS = { // Lucide icons (ISC)
  edit: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'],
  update: ['M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8', 'M21 3v5h-5', 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16', 'M8 16H3v5'],
  trash: ['M10 11v6', 'M14 11v6', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M3 6h18', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
  keep: ['M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7', 'M7 3v4a1 1 0 0 0 1 1h7'],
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
const iconBtn = (name, label, onclick, cls) => el('button', { type: 'button', class: `eg-icon-btn ${cls}`, title: label, 'aria-label': label, onclick }, icon(name));

let data = { sessions: [], autosaves: [], previous: null, settings: { ...SessionCore.DEFAULTS } };
let renaming = null;

async function send(type, extra = {}) {
  const res = await chrome.runtime.sendMessage({ type, ...extra });
  if (!res?.ok) throw new Error(res?.error || 'The action failed.');
  return res.result;
}

const summary = (s) => {
  const tabs = SessionCore.countTabs(s);
  const wins = s.windows.length;
  return `${wins} window${wins === 1 ? '' : 's'} · ${tabs} tab${tabs === 1 ? '' : 's'} · ${EG.fmtDate(s.updatedAt || s.createdAt)}`;
};

// ---------------------------------------------------------------- rendering
function tabsDetails(session, source) {
  const details = el('details', { class: 'session-tabs' }, el('summary', {}, 'Show tabs'));
  session.windows.forEach((w, index) => {
    const head = el('div', { class: 'win-head' }, el('b', {}, `Window ${index + 1}`), el('span', { class: 'eg-muted' }, `${w.tabs.length} tabs`));
    if (session.windows.length > 1) {
      head.append(el('button', { type: 'button', class: 'eg-btn eg-btn-sm act-restore-window', onclick: () => restore(source, session.id, index) }, 'Open window'));
    }
    details.append(head);
    for (const t of w.tabs) {
      const link = el('button', { type: 'button', class: 'tab-link eg-truncate', title: t.url }, t.title || t.url);
      link.addEventListener('click', () => {
        if (!SessionCore.restorable(t.url)) { EG.toast('Chrome does not allow opening this address.', 'error'); return; }
        chrome.tabs.create({ url: t.url, active: true }).catch(() => EG.toast('Chrome refused to open this address.', 'error'));
      });
      details.append(link);
    }
  });
  return details;
}

function sessionItem(session, source) {
  const item = el('div', { class: 'session', dataset: { id: session.id, source } });
  let title;
  if (renaming === session.id) {
    const input = el('input', { class: 'eg-input rename-input', value: session.name, 'aria-label': 'New name', maxlength: 120 });
    const form = el('form', { class: 'rename-form' }, input, el('button', { type: 'submit', class: 'eg-btn eg-btn-sm eg-btn-primary' }, 'Save'));
    form.addEventListener('submit', (e) => { e.preventDefault(); rename(session.id, input.value); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { renaming = null; render(); } });
    setTimeout(() => { input.focus(); input.select(); }, 0);
    title = form;
  } else {
    title = el('div', { class: 'session-name eg-truncate' }, session.name);
  }
  const actions = el('div', { class: 'session-actions' },
    el('button', { type: 'button', class: 'eg-btn eg-btn-sm eg-btn-primary act-restore', onclick: () => restore(source, session.id) }, 'Restore'));
  if (source === 'sessions') {
    actions.append(
      iconBtn('edit', `Rename "${session.name}"`, () => { renaming = session.id; render(); }, 'act-rename'),
      iconBtn('update', `Replace "${session.name}" with the tabs open now`, () => update(session.id), 'act-update'),
      iconBtn('trash', `Delete "${session.name}"`, () => remove(session.id), 'act-delete'));
  } else {
    actions.append(iconBtn('keep', 'Keep as a named session', () => keep(session), 'act-keep'));
  }
  item.append(el('div', { class: 'session-head' }, el('div', { class: 'session-text' }, title, el('div', { class: 'session-meta' }, summary(session))), actions), tabsDetails(session, source));
  return item;
}

function render() {
  const saved = $('#saved-list');
  saved.replaceChildren(...data.sessions.map((s) => sessionItem(s, 'sessions')));
  if (!data.sessions.length) saved.append(el('div', { class: 'eg-empty' }, 'No saved sessions yet. Save this window or all windows above.'));
  $('#saved-count').textContent = data.sessions.length ? String(data.sessions.length) : '';

  const auto = $('#auto-list');
  auto.replaceChildren();
  if (data.previous) auto.append(sessionItem(data.previous, 'previous'));
  for (const s of data.autosaves) auto.append(sessionItem({ ...s, name: `Auto-save · ${EG.fmtDate(s.updatedAt || s.createdAt)}` }, 'autosaves'));
  if (!auto.children.length) auto.append(el('div', { class: 'eg-empty' }, 'No auto-saves yet.'));
  $('#auto-hint').textContent = data.settings.autosaveMinutes > 0
    ? `Your open windows are saved every ${data.settings.autosaveMinutes} min and shortly after tabs change. "Before last close" is the state when Chrome was last closed.`
    : 'Auto-save is off. Turn it on in Settings.';

  const prev = data.previous;
  const showPrev = !!prev && !data.previousSeen;
  $('#previous').hidden = !showPrev;
  if (showPrev) $('#previous-text').textContent = `Chrome was closed with ${SessionCore.countTabs(prev)} tab${SessionCore.countTabs(prev) === 1 ? '' : 's'} in ${prev.windows.length} window${prev.windows.length === 1 ? '' : 's'}. Restore them?`;

  $('#autosave-minutes').value = String(data.settings.autosaveMinutes);
  $('#lazy').checked = !!data.settings.lazy;
}

async function load() {
  const all = await SessionCore.getAll();
  const { previousSeen = false } = await chrome.storage.local.get('previousSeen');
  data = { ...all, previousSeen };
  render();
}

// ---------------------------------------------------------------- actions
async function storeSessions(sessions) {
  await chrome.storage.local.set({ sessions });
  await load();
}

$('#save-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const scope = e.submitter?.dataset.scope || 'window';
  const win = await chrome.windows.getCurrent();
  const windows = await SessionCore.capture(scope, win.id);
  if (!windows.length) { EG.toast('There are no tabs to save.', 'error'); return; }
  const now = Date.now();
  const name = $('#save-name').value.trim() || `${scope === 'all' ? 'All windows' : 'Window'} – ${EG.fmtDate(now)}`;
  const session = { id: SessionCore.newId(), name, kind: 'manual', scope, createdAt: now, updatedAt: now, windows };
  await storeSessions([session, ...data.sessions]);
  $('#save-name').value = '';
  EG.toast(`Saved "${name}" (${SessionCore.countTabs(session)} tabs)`, 'ok');
});

async function rename(id, name) {
  renaming = null;
  const clean = name.trim().slice(0, 120);
  await storeSessions(data.sessions.map((s) => (s.id === id && clean ? { ...s, name: clean, updatedAt: Date.now() } : s)));
}

async function update(id) {
  const session = data.sessions.find((s) => s.id === id);
  if (!session) return;
  const win = await chrome.windows.getCurrent();
  const windows = await SessionCore.capture(session.scope || 'all', win.id);
  if (!windows.length) { EG.toast('There are no tabs to save.', 'error'); return; }
  await storeSessions(data.sessions.map((s) => (s.id === id ? { ...s, windows, updatedAt: Date.now() } : s)));
  EG.toast(`"${session.name}" now has the tabs open now`, 'ok');
}

async function remove(id) {
  await storeSessions(data.sessions.filter((s) => s.id !== id));
  EG.toast('Session deleted');
}

async function keep(session) {
  const now = Date.now();
  const copy = { ...session, id: SessionCore.newId(), kind: 'manual', name: session.kind === 'previous' ? `Before last close – ${EG.fmtDate(session.createdAt)}` : `Auto-save – ${EG.fmtDate(session.updatedAt || session.createdAt)}`, createdAt: now, updatedAt: now };
  await storeSessions([copy, ...data.sessions]);
  EG.toast('Kept as a named session', 'ok');
}

async function restore(source, id, windowIndex) {
  try {
    // New windows take the focus, which closes this popup: the service worker does the work.
    const report = await send('restore', { source, id, windowIndex });
    EG.toast(`Restored ${report.tabs} tab${report.tabs === 1 ? '' : 's'}${report.skipped.length ? ` · ${report.skipped.length} skipped` : ''}`, 'ok');
  } catch (err) {
    EG.toast(err.message, 'error');
  }
  await load();
}

$('#previous-restore').addEventListener('click', () => restore('previous', 'previous'));
$('#previous-dismiss').addEventListener('click', async () => { await send('dismissPrevious').catch(() => {}); await load(); });

// ---------------------------------------------------------------- settings, export, import
$('#autosave-minutes').addEventListener('change', async (e) => {
  await chrome.storage.local.set({ settings: { ...data.settings, autosaveMinutes: Number(e.target.value) } });
  await load();
});
$('#lazy').addEventListener('change', async (e) => {
  await chrome.storage.local.set({ settings: { ...data.settings, lazy: e.target.checked } });
  await load();
});

const exportList = () => [...data.sessions, ...(data.previous ? [data.previous] : []), ...data.autosaves];
$('#export-json').addEventListener('click', () => {
  if (!data.sessions.length) { EG.toast('Save a session first.', 'error'); return; }
  EG.download(`editgoo-sessions-${EG.today()}.json`, SessionCore.exportJson(data.sessions), 'application/json');
});
$('#export-urls').addEventListener('click', () => {
  const list = exportList();
  if (!list.length) { EG.toast('Nothing to export yet.', 'error'); return; }
  EG.download(`editgoo-sessions-${EG.today()}.txt`, SessionCore.exportUrls(list));
});
$('#import').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) { EG.toast('This file is too large.', 'error'); return; }
  const { sessions, errors } = SessionCore.parseImport(await file.text());
  if (!sessions.length) { EG.toast(errors[0] || 'No sessions found.', 'error'); return; }
  await storeSessions([...sessions, ...data.sessions]);
  const tabs = sessions.reduce((n, s) => n + SessionCore.countTabs(s), 0);
  EG.toast(`Imported ${sessions.length} session${sessions.length === 1 ? '' : 's'} (${tabs} tabs)${errors.length ? ` · ${errors.length} skipped` : ''}`, 'ok');
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.autosaves || changes.previous)) load();
});

(async () => {
  EG.tabs($('#views'));
  await load();
})();
