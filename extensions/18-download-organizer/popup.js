/* Editgoo Download Organizer – popup: on/off switch and recent downloads with actions. */
'use strict';
const $ = (id) => document.getElementById(id);

const ICONS = {
  open: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  show: '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
  pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
  resume: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
  cancel: '<circle cx="12" cy="12" r="10"/><path d="M4.929 4.929 19.07 19.071"/>',
  retry: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  erase: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
};

let settings = { ...DO.DEFAULT_SETTINGS };
let log = {};
let pollTimer = 0;

function iconButton(kind, label, onClick) {
  const btn = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: label, 'aria-label': label, dataset: { action: kind } });
  btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[kind]}</svg>`;
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    try { await onClick(); } catch (err) { EG.toast(err && err.message ? err.message : 'That did not work.', 'error', 3000); }
    render();
  });
  return btn;
}

const baseName = (item) => (item.filename ? item.filename.split(/[\\/]/).pop() : '') || decodeURIComponent((item.finalUrl || item.url || '').split(/[?#]/)[0].split('/').pop() || 'download');

function folderOf(item) {
  const entry = log[item.id];
  if (entry && entry.path.includes('/')) return entry.path.split('/').slice(0, -1).join('/');
  const parts = (item.filename || '').split(/[\\/]/);
  return parts.length > 1 ? parts[parts.length - 2] : '';
}

const ERRORS = {
  USER_CANCELED: 'Cancelled', NETWORK_FAILED: 'Network error', NETWORK_TIMEOUT: 'Timed out', NETWORK_DISCONNECTED: 'Offline',
  SERVER_FAILED: 'Server error', SERVER_FORBIDDEN: 'Not allowed by the site', SERVER_BAD_CONTENT: 'File not found on the server',
  FILE_NO_SPACE: 'Disk is full', FILE_ACCESS_DENIED: 'No access to the folder', FILE_NAME_TOO_LONG: 'Name too long',
  FILE_BLOCKED: 'Blocked by Windows', FILE_VIRUS_INFECTED: 'Blocked by virus scan', FILE_FAILED: 'Could not save the file',
};

function describe(item) {
  const size = item.totalBytes > 0 ? EG.fmtBytes(item.totalBytes) : '';
  if (item.state === 'in_progress') {
    const pct = item.totalBytes > 0 ? Math.round((item.bytesReceived / item.totalBytes) * 100) : null;
    const text = `${item.paused ? 'Paused' : 'Downloading'}${pct !== null ? ` · ${pct}%` : ''}${size ? ` of ${size}` : ''}`;
    return { text, pct: pct ?? 0, error: false };
  }
  if (item.state === 'interrupted') return { text: ERRORS[item.error] || 'Failed', error: item.error !== 'USER_CANCELED' };
  if (item.exists === false) return { text: 'File moved or deleted', error: false };
  return { text: [size, item.startTime ? new Date(item.startTime).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''].filter(Boolean).join(' · '), error: false };
}

function row(item) {
  const name = baseName(item);
  const { ext } = DO.splitName(name);
  const entry = log[item.id];
  const category = entry ? entry.category : DO.categorize(name, item.mime, settings.categories);
  const state = describe(item);
  const folder = folderOf(item);

  const meta = EG.el('div', { class: 'do-meta eg-truncate' });
  if (folder) meta.append(EG.el('span', { class: 'do-folder', title: entry ? `Downloads/${folder}` : folder }, entry ? folder : `…/${folder}`), ' · ');
  meta.append(EG.el('span', { class: state.error ? 'do-state-error' : '' }, state.text));

  const body = EG.el('div', { class: 'do-body' }, EG.el('div', { class: 'do-name eg-truncate', title: name }, name), meta);
  if (item.state === 'in_progress') {
    const bar = EG.el('div', { class: 'do-progress' }, EG.el('span', { style: { width: `${state.pct}%` } }));
    body.append(bar);
  }

  const actions = EG.el('div', { class: 'do-actions' });
  if (item.state === 'complete' && item.exists !== false) {
    actions.append(iconButton('open', 'Open file', () => chrome.downloads.open(item.id)));
    actions.append(iconButton('show', 'Show in folder', () => chrome.downloads.show(item.id)));
  } else if (item.state === 'in_progress') {
    actions.append(item.paused
      ? iconButton('resume', 'Resume', () => chrome.downloads.resume(item.id))
      : iconButton('pause', 'Pause', () => chrome.downloads.pause(item.id)));
    actions.append(iconButton('cancel', 'Cancel download', () => chrome.downloads.cancel(item.id)));
  } else if (item.state === 'interrupted') {
    if (item.canResume) actions.append(iconButton('resume', 'Resume', () => chrome.downloads.resume(item.id)));
    else if (/^https?:/i.test(item.finalUrl || item.url)) actions.append(iconButton('retry', 'Download again', () => chrome.downloads.download({ url: item.finalUrl || item.url })));
  }
  actions.append(iconButton('erase', 'Remove from list (the file is kept)', () => chrome.downloads.erase({ id: item.id })));

  return EG.el('div', { class: 'eg-list-item do-item', dataset: { id: item.id } },
    EG.el('span', { class: 'do-ext', dataset: { cat: category }, 'aria-hidden': 'true' }, (ext || '?').slice(0, 4)),
    body, actions);
}

let renderQueued = false;
async function render() {
  if (renderQueued) return;
  renderQueued = true;
  await new Promise((r) => setTimeout(r, 30));
  renderQueued = false;
  const text = $('search').value.trim();
  const query = { orderBy: ['-startTime'], limit: 40 };
  if (text) query.query = text.split(/\s+/);
  const [items, stored] = await Promise.all([chrome.downloads.search(query), chrome.storage.local.get('log')]);
  log = stored.log || {};
  const visible = items.filter((i) => i.filename || i.url);
  const list = $('list');
  list.replaceChildren(...visible.map(row));
  list.hidden = !visible.length;
  $('empty').hidden = !!visible.length;
  $('empty').textContent = text ? 'No downloads match your search.' : 'No downloads yet. New files will be sorted as they arrive.';
  $('count').hidden = !visible.length;
  $('count').textContent = `${visible.length}${visible.length === 40 ? '+' : ''}`;
  const busy = visible.some((i) => i.state === 'in_progress' && !i.paused);
  if (busy && !pollTimer) pollTimer = setInterval(render, 1000);
  if (!busy && pollTimer) { clearInterval(pollTimer); pollTimer = 0; }
}

function showWhere() {
  const base = DO.sanitizeSegment(settings.baseFolder || '');
  const parts = ['Downloads', base, '<type>', settings.siteFolders ? '<site>' : ''].filter(Boolean);
  $('where').textContent = settings.enabled
    ? `New files go to ${parts.join('/')}${settings.rules && settings.rules.some((r) => r.enabled !== false) ? ', or where your rules say' : ''}.`
    : 'Off: Chrome saves new files as usual.';
}

async function init() {
  const data = await chrome.storage.local.get('settings');
  settings = { ...DO.DEFAULT_SETTINGS, ...(data.settings || {}) };
  $('enabled').checked = settings.enabled;
  showWhere();
  render();
}

$('enabled').addEventListener('change', async (e) => {
  settings = { ...settings, enabled: e.target.checked };
  await chrome.storage.local.set({ settings });
  showWhere();
  EG.toast(settings.enabled ? 'Auto-sort is on' : 'Auto-sort is off', settings.enabled ? 'ok' : 'info');
});
$('search').addEventListener('input', EG.debounce(render, 200));
for (const id of ['open-options', 'footer-options']) {
  $(id).addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });
}
chrome.downloads.onCreated.addListener(render);
chrome.downloads.onChanged.addListener(render);
chrome.downloads.onErased.addListener(render);
init();
