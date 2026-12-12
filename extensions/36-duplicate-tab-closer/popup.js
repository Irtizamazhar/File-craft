'use strict';
// Editgoo Duplicate Tab Closer – popup. Finds tabs that show the same page and closes the extra copies.
const { $, el } = EG;

let settings = { ...Dupes.DEFAULTS };
let groups = [];
let windowNumbers = new Map(); // windowId -> 1, 2, … (shown only when tabs span several windows)
const picked = new Map();      // tabId -> checked; keeps the user's choices between re-scans

const KEEP_HINTS = {
  active: 'Keeps the tab you are on (or the copy you used last) and closes the others.',
  pinned: 'Keeps a pinned copy when there is one and closes the others.',
  oldest: 'Keeps the copy that was opened first and closes the others.',
  newest: 'Keeps the newest copy and closes the others.',
};

async function loadSettings() {
  const { settings: saved } = await chrome.storage.local.get('settings');
  settings = { ...Dupes.DEFAULTS, ...(saved || {}) };
}
const saveSettings = () => chrome.storage.local.set({ settings });

// ---------------------------------------------------------------- scan + render
async function scan() {
  const [tabs, win] = await Promise.all([chrome.tabs.query({}), chrome.windows.getLastFocused().catch(() => null)]);
  groups = Dupes.findGroups(tabs, { ...settings, focusedWindowId: win?.id });
  const ids = [...new Set(tabs.map((t) => t.windowId))].sort((a, b) => a - b);
  windowNumbers = new Map(ids.map((id, i) => [id, i + 1]));
  // Default selection: every copy except the one to keep (and pinned copies when they are protected).
  const live = new Set();
  for (const g of groups) {
    for (const tab of g.tabs) {
      live.add(tab.id);
      if (!picked.has(tab.id)) picked.set(tab.id, tab !== g.keep && !(settings.protectPinned && tab.pinned));
    }
  }
  for (const id of [...picked.keys()]) if (!live.has(id)) picked.delete(id);
  render();
}

function favicon(tab) {
  const url = tab.favIconUrl || '';
  const letter = (EG.hostname(Dupes.tabUrl(tab)).replace(/^www\./, '')[0] || '•').toUpperCase();
  const fallback = el('span', { class: 'fav fav-letter', 'aria-hidden': 'true' }, letter);
  if (!/^(https?:|data:image\/)/i.test(url)) return fallback;
  const img = el('img', { class: 'fav', src: url, alt: '', width: 16, height: 16 });
  img.addEventListener('error', () => img.replaceWith(fallback), { once: true });
  return img;
}

function tabRow(group, tab) {
  const title = tab.title || Dupes.tabUrl(tab);
  const box = el('input', { type: 'checkbox', class: 'pick', 'aria-label': `Select "${title}" to close` });
  box.checked = !!picked.get(tab.id);
  box.addEventListener('change', () => { picked.set(tab.id, box.checked); updateActions(); });
  const badges = [];
  if (tab === group.keep) badges.push(el('span', { class: 'eg-badge eg-badge-ok' }, 'Keep'));
  if (tab.active) badges.push(el('span', { class: 'eg-badge eg-badge-muted' }, 'Open'));
  if (tab.pinned) badges.push(el('span', { class: 'eg-badge eg-badge-muted' }, 'Pinned'));
  if (windowNumbers.size > 1) badges.push(el('span', { class: 'eg-badge eg-badge-muted' }, `Window ${windowNumbers.get(tab.windowId)}`));
  const link = el('button', { type: 'button', class: 'tab-link eg-truncate', title: `Go to this tab\n${Dupes.tabUrl(tab)}` }, title);
  link.addEventListener('click', () => focusTab(tab));
  return el('div', { class: 'eg-list-item tab-row', dataset: { tabId: tab.id } }, box, favicon(tab), link, el('span', { class: 'row-badges' }, badges));
}

function render() {
  const box = $('#groups');
  box.replaceChildren();
  const extra = Dupes.extraCount(groups);
  const pill = $('#count-pill');
  pill.hidden = !extra;
  pill.textContent = String(extra);
  if (!groups.length) {
    $('#summary').textContent = 'No duplicate tabs found.';
    box.append(el('div', { class: 'eg-empty' }, 'Every open page is unique. Duplicates will show up here.'));
  } else {
    $('#summary').textContent = `${extra} duplicate tab${extra === 1 ? '' : 's'} of ${groups.length} page${groups.length === 1 ? '' : 's'}`;
    for (const g of groups) {
      const head = el('div', { class: 'group-head' },
        el('span', { class: 'group-url eg-truncate', title: g.url }, Dupes.label(g.url)),
        el('span', { class: 'eg-badge' }, `${g.tabs.length} tabs`));
      box.append(el('div', { class: 'group' }, head, el('div', { class: 'eg-list' }, g.tabs.map((t) => tabRow(g, t)))));
    }
  }
  $('#keep-hint').textContent = groups.length ? KEEP_HINTS[settings.keep] || '' : '';
  $('#actions').hidden = !groups.length;
  updateActions();
}

function selectedTabs() {
  return groups.flatMap((g) => g.tabs).filter((t) => picked.get(t.id));
}

function updateActions() {
  const n = selectedTabs().length;
  const closeBtn = $('#close-selected');
  closeBtn.disabled = !n;
  closeBtn.textContent = n ? `Close selected (${n})` : 'Close selected';
  $('#keep-one').disabled = !Dupes.extras(groups, settings).length;
}

// ---------------------------------------------------------------- actions
async function focusTab(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
}

async function closeTabs(tabs) {
  if (!tabs.length) return;
  // Note: if the tab you are on is among them, Chrome closes this popup together with it.
  const ids = tabs.map((t) => t.id);
  try {
    await chrome.tabs.remove(ids);
    EG.toast(`Closed ${ids.length} tab${ids.length === 1 ? '' : 's'}`, 'ok');
  } catch (err) {
    EG.toast('Some tabs could not be closed (they may already be gone).', 'error');
  }
  await scan();
}

$('#close-selected').addEventListener('click', () => closeTabs(selectedTabs()));
$('#keep-one').addEventListener('click', () => closeTabs(Dupes.extras(groups, settings)));
$('#rescan').addEventListener('click', async () => { picked.clear(); await scan(); EG.toast('Tabs scanned again'); });

// ---------------------------------------------------------------- settings
function renderSettings() {
  for (const input of EG.$$('[data-setting]')) {
    const key = input.dataset.setting;
    if (input.type === 'checkbox') input.checked = !!settings[key];
    else input.value = settings[key];
  }
}

for (const input of EG.$$('[data-setting]')) {
  input.addEventListener('change', async () => {
    settings[input.dataset.setting] = input.type === 'checkbox' ? input.checked : input.value;
    await saveSettings();
    picked.clear(); // new rules: start again from the default selection
    await scan();
  });
}

// The notification option needs the optional "notifications" permission, asked for at the moment it is turned on.
$('#notify').addEventListener('change', (event) => {
  const box = event.target;
  if (!box.checked) {
    settings.notify = false;
    saveSettings();
    chrome.permissions.remove({ permissions: ['notifications'] }).catch(() => {});
    return;
  }
  // Must be the first call in the click handler: Chrome only shows the prompt during a user gesture.
  chrome.permissions.request({ permissions: ['notifications'] })
    .catch(() => chrome.permissions.contains({ permissions: ['notifications'] }))
    .then(async (granted) => {
      box.checked = !!granted;
      settings.notify = !!granted;
      await saveSettings();
      if (!granted) EG.toast('Notifications were not allowed.', 'error');
    });
});

async function showLastPrevented() {
  const { lastPrevented } = await chrome.storage.session.get('lastPrevented').catch(() => ({}));
  const box = $('#last-prevented');
  if (!lastPrevented || Date.now() - lastPrevented.at > 6 * 3600 * 1000) { box.hidden = true; return; }
  const mins = Math.round((Date.now() - lastPrevented.at) / 60000);
  box.textContent = `Last duplicate stopped: "${lastPrevented.title}" (${mins < 1 ? 'just now' : `${mins} min ago`}).`;
  box.hidden = false;
}

// Keep the list current while the popup is open.
const rescanSoon = EG.debounce(() => scan(), 200);
chrome.tabs.onRemoved.addListener(rescanSoon);
chrome.tabs.onCreated.addListener(rescanSoon);
chrome.tabs.onUpdated.addListener((id, info) => { if (info.url || info.status === 'complete' || info.title) rescanSoon(); });

(async () => {
  EG.tabs($('#views'));
  await loadSettings();
  renderSettings();
  const notifyGranted = await chrome.permissions.contains({ permissions: ['notifications'] }).catch(() => false);
  $('#notify').checked = settings.notify && notifyGranted;
  await scan();
  await showLastPrevented();
})();
