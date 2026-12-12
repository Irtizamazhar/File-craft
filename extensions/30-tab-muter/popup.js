'use strict';
// Editgoo Tab Muter – popup: current tab, tabs with sound, mute all except this tab, auto-mute settings.
const { $, el } = EG;

const SVG_NS = 'http://www.w3.org/2000/svg';
const PATHS = { // Lucide volume-2 / volume-x (ISC)
  sound: ['M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z', 'M16 9a5 5 0 0 1 0 6', 'M19.364 18.364a9 9 0 0 0 0-12.728'],
  muted: ['M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z', 'm16.5 14.5 5-5', 'm16.5 9.5 5 5'],
};
function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  for (const d of PATHS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

let current = null;
let settings = { ...Muter.DEFAULTS };

async function send(type, extra = {}) {
  const res = await chrome.runtime.sendMessage({ type, ...extra });
  if (!res?.ok) throw new Error(res?.error || 'The action failed.');
  return res.result;
}

const hostOf = (url) => {
  if (/^file:/i.test(url || '')) return 'Local file';
  if (!/^https?:/i.test(url || '')) return (url || 'Page').replace(/\/$/, '').slice(0, 40); // about:blank, chrome://…
  return EG.hostname(url).replace(/^www\./, '') || 'Page';
};

function favicon(tab) {
  const url = tab.favIconUrl || '';
  const fallback = el('span', { class: 'fav fav-letter', 'aria-hidden': 'true' }, (hostOf(tab.url)[0] || '•').toUpperCase());
  if (!/^(https?:|data:image\/)/i.test(url)) return fallback;
  const img = el('img', { class: 'fav', src: url, alt: '', width: 16, height: 16 });
  img.addEventListener('error', () => img.replaceWith(fallback), { once: true });
  return img;
}

function status(tab) {
  if (Muter.isMuted(tab)) return { text: 'Muted', cls: 'eg-badge-muted' };
  if (tab.audible) return { text: 'Playing', cls: 'eg-badge-ok' };
  return { text: 'No sound', cls: 'eg-badge-muted' };
}

// ---------------------------------------------------------------- render
function renderCurrent() {
  const btn = $('#toggle-current');
  if (!current) {
    $('#current-title').textContent = 'No tab';
    $('#current-meta').textContent = '';
    btn.disabled = true;
    return;
  }
  $('#current-title').textContent = current.title || current.url || 'Current tab';
  $('#current-title').title = current.title || '';
  $('#current-meta').textContent = `${hostOf(current.url)} · ${status(current).text}`;
  const muted = Muter.isMuted(current);
  btn.replaceChildren(icon(muted ? 'sound' : 'muted'), muted ? 'Unmute' : 'Mute');
  btn.className = `eg-btn ${muted ? 'eg-btn-dark' : 'eg-btn-primary'}`;
  btn.setAttribute('aria-label', muted ? 'Unmute this tab' : 'Mute this tab');
  btn.disabled = false;
}

function renderList(tabs) {
  const list = $('#sound-list');
  list.replaceChildren();
  for (const tab of tabs) {
    const muted = Muter.isMuted(tab);
    const st = status(tab);
    const title = tab.title || tab.url;
    const go = el('button', { type: 'button', class: 'row-title eg-truncate', title: `Go to this tab\n${tab.url}` }, title);
    go.addEventListener('click', async () => {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
    });
    const toggle = el('button', {
      type: 'button',
      class: `eg-icon-btn row-toggle${muted ? ' is-muted' : ''}`,
      'aria-label': `${muted ? 'Unmute' : 'Mute'} "${title}"`,
      title: muted ? 'Unmute' : 'Mute',
      'aria-pressed': String(muted),
    }, icon(muted ? 'muted' : 'sound'));
    toggle.addEventListener('click', () => act(() => send('set', { tabId: tab.id, muted: !muted })));
    list.append(el('div', { class: 'eg-list-item sound-row', dataset: { tabId: tab.id, muted: String(muted) } },
      favicon(tab),
      el('div', { class: 'row-text' }, go, el('span', { class: 'row-host' }, hostOf(tab.url))),
      el('span', { class: `eg-badge ${st.cls}` }, st.text),
      toggle));
  }
  list.hidden = !tabs.length;
  $('#sound-empty').hidden = !!tabs.length;
  const muted = tabs.filter(Muter.isMuted).length;
  $('#unmute-all').disabled = !muted;
  $('#unmute-all').textContent = muted ? `Unmute all (${muted})` : 'Unmute all';
}

function renderAllowList() {
  const box = $('#allow-list');
  box.replaceChildren();
  if (!settings.allowList.length) box.append(el('span', { class: 'eg-hint' }, 'No allowed sites yet.'));
  for (const site of settings.allowList) {
    const remove = el('button', { type: 'button', class: 'chip-x', 'aria-label': `Remove ${site}`, title: 'Remove' }, '×');
    remove.addEventListener('click', () => updateAllowList(settings.allowList.filter((s) => s !== site)));
    box.append(el('span', { class: 'chip' }, site, remove));
  }
  const host = current && /^https?:/i.test(current.url || '') ? Muter.cleanHost(current.url) : '';
  const quick = $('#allow-current');
  quick.hidden = !host || Muter.isAllowed(current.url, settings.allowList);
  quick.textContent = `+ Allow ${host}`;
  quick.dataset.host = host;
  $('#auto-mute').checked = !!settings.autoMute;
  $('#badge').checked = !!settings.badge;
}

async function refresh() {
  const [tabs, active] = await Promise.all([chrome.tabs.query({}), EG.activeTab()]);
  current = active || null;
  renderCurrent();
  renderList(Muter.soundTabs(tabs));
  renderAllowList();
}

async function act(fn, okMessage) {
  try {
    await fn();
    if (okMessage) EG.toast(okMessage, 'ok');
  } catch (err) {
    EG.toast(err.message || 'Something went wrong.', 'error');
  }
  await refresh();
}

// ---------------------------------------------------------------- actions
$('#toggle-current').addEventListener('click', () => current && act(() => send('toggle', { tabId: current.id })));
$('#mute-others').addEventListener('click', () => current && act(async () => {
  const n = await send('muteOthers', { tabId: current.id });
  if (!n) EG.toast('Other tabs were already muted.');
}, 'Only this tab can play sound now'));
$('#unmute-all').addEventListener('click', () => act(() => send('unmuteAll'), 'All tabs unmuted'));

async function updateAllowList(list) {
  settings = await Muter.saveSettings({ allowList: [...new Set(list)].sort() });
  renderAllowList();
}

$('#allow-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = $('#allow-input');
  const site = Muter.cleanHost(input.value);
  if (!site) { EG.toast('Enter a site such as example.com', 'error'); input.focus(); return; }
  if (settings.allowList.includes(site)) { EG.toast(`${site} is already allowed`); return; }
  await updateAllowList([...settings.allowList, site]);
  input.value = '';
  EG.toast(`${site} will not be auto-muted`, 'ok');
});
$('#allow-current').addEventListener('click', async (event) => {
  const site = event.currentTarget.dataset.host;
  if (site) await updateAllowList([...settings.allowList, site]);
});
$('#auto-mute').addEventListener('change', async (event) => {
  settings = await Muter.saveSettings({ autoMute: event.target.checked });
  EG.toast(event.target.checked ? 'New tabs will start muted' : 'Auto-mute is off', 'ok');
});
$('#badge').addEventListener('change', async (event) => {
  settings = await Muter.saveSettings({ badge: event.target.checked });
});

async function showShortcut() {
  const commands = await chrome.commands.getAll().catch(() => []);
  const toggle = commands.find((c) => c.name === 'toggle-mute');
  const others = commands.find((c) => c.name === 'mute-others');
  const box = $('#shortcut');
  box.replaceChildren();
  const parts = [];
  if (toggle?.shortcut) parts.push(el('span', {}, el('span', { class: 'eg-kbd' }, toggle.shortcut), ' mute this tab'));
  if (others?.shortcut) parts.push(el('span', {}, el('span', { class: 'eg-kbd' }, others.shortcut), ' mute the others'));
  const change = el('a', { href: '#', class: 'shortcut-link' }, parts.length ? 'Change' : 'Set keyboard shortcuts');
  change.addEventListener('click', (e) => { e.preventDefault(); chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); });
  box.append(...parts.flatMap((p, i) => (i ? [' · ', p] : [p])), parts.length ? ' · ' : '', change);
}

// Live updates while the popup is open.
const refreshSoon = EG.debounce(refresh, 150);
chrome.tabs.onUpdated.addListener((id, info) => { if ('audible' in info || info.mutedInfo || info.title || info.url) refreshSoon(); });
chrome.tabs.onRemoved.addListener(refreshSoon);
chrome.tabs.onCreated.addListener(refreshSoon);

(async () => {
  EG.tabs($('#views'));
  settings = await Muter.getSettings();
  await refresh();
  await showShortcut();
})();
