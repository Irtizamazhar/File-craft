'use strict';
// Editgoo Page Zoom – popup: zoom of the current tab, per-site zoom list, default zoom, image hover zoom access.
const { $, el } = EG;

let tab = null;
let settings = { ...ZoomCore.DEFAULTS };
let sites = {};

async function send(type, extra = {}) {
  const res = await chrome.runtime.sendMessage({ type, ...extra });
  if (!res?.ok) throw new Error(res?.error || 'The action failed.');
  return res.result;
}
const siteKey = () => (tab ? ZoomCore.siteKey(tab.url) : '');

// ---------------------------------------------------------------- zoom view
async function renderZoom() {
  const key = siteKey();
  $('#site-host').textContent = key || (tab?.url ? 'This page' : 'No page');
  let zoom = 1;
  try { zoom = await chrome.tabs.getZoom(tab.id); } catch { /* some pages cannot be zoomed */ }
  $('#zoom-value').textContent = ZoomCore.pct(zoom);
  for (const btn of EG.$$('#presets button')) btn.setAttribute('aria-pressed', String(ZoomCore.same(Number(btn.dataset.zoom), zoom)));
  const saved = key ? sites[key] : undefined;
  const state = $('#site-state');
  if (!key) state.textContent = 'Not a website';
  else if (saved !== undefined) state.textContent = `Saved ${ZoomCore.pct(saved)}`;
  else state.textContent = `Default ${ZoomCore.pct(settings.defaultZoom)}`;
  state.className = `eg-badge ${saved !== undefined ? '' : 'eg-badge-muted'}`;
  // Without "remember", offer to save the current zoom for the site explicitly.
  const saveBtn = $('#save-site');
  saveBtn.hidden = !key || (saved !== undefined && ZoomCore.same(saved, zoom)) || (saved === undefined && ZoomCore.same(zoom, settings.defaultZoom));
  saveBtn.textContent = `Use ${ZoomCore.pct(zoom)} for ${key}`;
  saveBtn.dataset.zoom = String(zoom);
}

async function setZoom(factor) {
  if (!tab) return;
  try {
    await send('set', { tabId: tab.id, factor });
  } catch {
    EG.toast('Chrome does not allow zooming this page.', 'error');
  }
  await refreshData();
}

$('#zoom-in').addEventListener('click', async () => setZoom(ZoomCore.step(await chrome.tabs.getZoom(tab.id), +1)));
$('#zoom-out').addEventListener('click', async () => setZoom(ZoomCore.step(await chrome.tabs.getZoom(tab.id), -1)));
$('#zoom-reset').addEventListener('click', async () => {
  if (!tab) return;
  await send('reset', { tabId: tab.id }).catch(() => EG.toast('Chrome does not allow zooming this page.', 'error'));
  await refreshData();
});
$('#save-site').addEventListener('click', async (e) => {
  const key = siteKey();
  if (!key) return;
  const value = Number(e.currentTarget.dataset.zoom);
  if (ZoomCore.same(value, settings.defaultZoom)) delete sites[key]; else sites[key] = ZoomCore.round(value);
  await ZoomCore.setSites(sites);
  EG.toast(`${key} will open at ${ZoomCore.pct(value)}`, 'ok');
  await refreshData();
});
$('#default-zoom').addEventListener('change', async (e) => {
  settings = await ZoomCore.saveSettings({ defaultZoom: Number(e.target.value) });
  if (tab) await send('apply', { tabId: tab.id }).catch(() => {});
  EG.toast(`Default zoom: ${ZoomCore.pct(settings.defaultZoom)}`, 'ok');
  await refreshData();
});
$('#remember').addEventListener('change', async (e) => {
  settings = await ZoomCore.saveSettings({ remember: e.target.checked });
});

// ---------------------------------------------------------------- sites view
function renderSites() {
  const list = $('#site-list');
  list.replaceChildren();
  const entries = Object.entries(sites).sort((a, b) => a[0].localeCompare(b[0]));
  for (const [key, value] of entries) {
    const del = el('button', { type: 'button', class: 'eg-icon-btn act-forget', title: 'Forget', 'aria-label': `Forget the zoom of ${key}` }, '×');
    del.addEventListener('click', async () => {
      delete sites[key];
      await ZoomCore.setSites(sites);
      await refreshData();
    });
    list.append(el('div', { class: 'eg-list-item site-row', dataset: { site: key } },
      el('span', { class: 'eg-truncate eg-grow site-name' }, key),
      el('span', { class: 'eg-badge' }, ZoomCore.pct(value)), del));
  }
  list.hidden = !entries.length;
  $('#site-empty').hidden = !!entries.length;
  $('#clear-sites').hidden = !entries.length;
  $('#site-count').textContent = entries.length ? String(entries.length) : '';
}
$('#clear-sites').addEventListener('click', async () => {
  sites = {};
  await ZoomCore.setSites(sites);
  EG.toast('All site zooms forgotten');
  await refreshData();
});

// ---------------------------------------------------------------- image hover zoom
async function renderHover() {
  const canUse = !!tab && EG.canScript(tab.url) && /^https?:/i.test(tab.url);
  const all = await SiteAccess.hasAll().catch(() => false);
  const site = canUse && !all ? await SiteAccess.has(tab.url) : false;
  const box = $('#hover-state');
  if (all) { box.textContent = 'Image zoom is on for all sites ✓'; box.className = 'eg-notice eg-notice-ok'; }
  else if (site) { box.textContent = `Image zoom is always on for ${EG.hostname(tab.url)} ✓`; box.className = 'eg-notice eg-notice-ok'; }
  else if (!canUse) { box.textContent = 'Chrome does not allow extensions on this page. Open a website to use image zoom.'; box.className = 'eg-notice eg-notice-warn'; }
  else { box.textContent = 'Image zoom is off on this site. Use it on this tab once, or turn it on for good.'; box.className = 'eg-notice'; }
  $('#hover-tab').disabled = !canUse || all || site;
  $('#hover-site').disabled = !canUse || all || site;
  $('#hover-all').disabled = all;
  $('#hover-off').disabled = !all && !site;
  $('#hover-enabled').checked = !!settings.hover.enabled;
  $('#hover-modifier').value = settings.hover.modifier;
  $('#hover-delay').value = String(settings.hover.delay);
  $('#hover-min').value = String(settings.hover.minSize);
}

const injectHere = () => chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/hoverzoom.js'] });

$('#hover-tab').addEventListener('click', async () => {
  try {
    await injectHere();
    EG.toast('Image zoom is on for this tab', 'ok');
  } catch {
    EG.toast('Chrome does not allow extensions on this page.', 'error');
  }
});
$('#hover-site').addEventListener('click', () => {
  const url = tab.url;
  SiteAccess.request(url).then(async (granted) => { // first call in the click: Chrome needs the user gesture
    if (!granted) { EG.toast('Access was not granted.', 'error'); return; }
    await injectHere().catch(() => {});
    EG.toast(`Image zoom is always on for ${EG.hostname(url)}`, 'ok');
    renderHover();
  }).catch((err) => EG.toast(err.message, 'error'));
});
$('#hover-all').addEventListener('click', () => {
  SiteAccess.requestAll().then(async (granted) => {
    if (!granted) { EG.toast('Access was not granted.', 'error'); return; }
    if (tab && EG.canScript(tab.url)) await injectHere().catch(() => {});
    EG.toast('Image zoom is on for all sites', 'ok');
    renderHover();
  }).catch((err) => EG.toast(err.message, 'error'));
});
$('#hover-off').addEventListener('click', async () => {
  if (await SiteAccess.hasAll()) await SiteAccess.revokeAll().catch(() => false);
  if (tab && /^https?:/i.test(tab.url)) await SiteAccess.revoke(tab.url);
  EG.toast('Image zoom turned off (open pages keep it until they reload)');
  renderHover();
});

async function saveHover(patch) {
  settings = await ZoomCore.saveSettings({ hover: { ...settings.hover, ...patch } });
}
$('#hover-enabled').addEventListener('change', (e) => saveHover({ enabled: e.target.checked }));
$('#hover-modifier').addEventListener('change', (e) => saveHover({ modifier: e.target.value }));
$('#hover-delay').addEventListener('change', (e) => saveHover({ delay: Number(e.target.value) }));
$('#hover-min').addEventListener('change', (e) => saveHover({ minSize: Number(e.target.value) }));

// ---------------------------------------------------------------- start
async function refreshData() {
  [settings, sites] = await Promise.all([ZoomCore.getSettings(), ZoomCore.getSites()]);
  $('#default-zoom').value = String(settings.defaultZoom);
  $('#remember').checked = !!settings.remember;
  renderSites();
  await renderZoom();
}

async function showShortcuts() {
  const cmds = await chrome.commands.getAll().catch(() => []);
  const keys = Object.fromEntries(cmds.map((c) => [c.name, c.shortcut]));
  const box = $('#shortcut');
  box.replaceChildren();
  const parts = [['zoom-in', 'zoom in'], ['zoom-out', 'zoom out'], ['zoom-reset', 'reset']].filter(([n]) => keys[n]);
  for (const [n, label] of parts) box.append(el('span', {}, el('span', { class: 'eg-kbd' }, keys[n]), ` ${label}`));
  const link = el('a', { href: '#' }, parts.length ? 'Change' : 'Set keyboard shortcuts');
  link.addEventListener('click', (e) => { e.preventDefault(); chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); });
  box.append(link);
}

chrome.tabs.onZoomChange.addListener(({ tabId }) => { if (tab && tabId === tab.id) setTimeout(refreshData, 50); });

(async () => {
  EG.tabs($('#views'), (name) => { if (name === 'hover') renderHover(); });
  for (const f of ZoomCore.PRESETS) {
    const b = el('button', { type: 'button', class: 'preset', dataset: { zoom: f } }, ZoomCore.pct(f));
    b.addEventListener('click', () => setZoom(f));
    $('#presets').append(b);
    $('#default-zoom').append(el('option', { value: String(f) }, ZoomCore.pct(f)));
  }
  tab = await EG.activeTab();
  await refreshData();
  await showShortcuts();
})();
