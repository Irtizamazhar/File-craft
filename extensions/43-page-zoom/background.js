/* Editgoo Page Zoom – service worker: applies per-site and default zoom, remembers zoom changes, keyboard
   shortcuts, and keeps the image hover zoom script registered on the sites you allowed. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/site-access.js', 'js/zoom-core.js');

// Image hover zoom on every site the user granted ("this site" or "all sites"). activeTab covers one-off use.
SiteAccess.keepInSync([{ id: 'hover-zoom', js: ['content/hoverzoom.js'], runAt: 'document_idle' }]);

// Hosts that received a non-100% default zoom from the extension (Chrome remembers it per host), so they can be
// set back when the default changes. Capped list in chrome.storage.local.
async function getDefaulted() {
  const { defaulted = [] } = await chrome.storage.local.get('defaulted');
  return defaulted;
}
async function markDefaulted(key, on) {
  const list = await getDefaulted();
  const has = list.includes(key);
  if (on === has) return;
  const next = on ? [...list, key].slice(-2000) : list.filter((k) => k !== key);
  await chrome.storage.local.set({ defaulted: next });
}

/** Applies the zoom the extension wants for the tab's site. Returns the zoom factor the tab has afterwards. */
async function applyZoom(tab) {
  if (!tab?.id || !tab.url) return null;
  const key = ZoomCore.siteKey(tab.url);
  if (!key) return null;
  const [sites, settings, defaulted] = await Promise.all([ZoomCore.getSites(), ZoomCore.getSettings(), getDefaulted()]);
  const want = ZoomCore.desiredZoom(tab.url, sites, settings, defaulted);
  const now = await chrome.tabs.getZoom(tab.id).catch(() => null);
  if (want === null || now === null) return now;
  if (sites[key] === undefined) await markDefaulted(key, !ZoomCore.same(want, 1));
  if (ZoomCore.same(now, want)) return now;
  await chrome.tabs.setZoom(tab.id, want).catch(() => {});
  return want;
}

async function currentTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

/** Back to the default zoom and forget the site's own zoom. */
async function resetTab(tab) {
  const key = ZoomCore.siteKey(tab.url);
  if (key) {
    const sites = await ZoomCore.getSites();
    delete sites[key];
    await ZoomCore.setSites(sites);
  }
  const settings = await ZoomCore.getSettings();
  await chrome.tabs.setZoom(tab.id, settings.defaultZoom || 1);
  return settings.defaultZoom || 1;
}

/** Sets a zoom on a tab and saves it as the site's zoom (popup buttons, presets and shortcuts). */
async function setTabZoom(tab, factor) {
  const value = Math.min(5, Math.max(0.25, ZoomCore.round(factor)));
  await chrome.tabs.setZoom(tab.id, value);
  const settings = await ZoomCore.getSettings();
  const key = ZoomCore.siteKey(tab.url);
  if (key && settings.remember) await saveSiteZoom(key, value, settings);
  return value;
}

async function saveSiteZoom(key, value, settings) {
  const sites = await ZoomCore.getSites();
  if (ZoomCore.same(value, settings.defaultZoom || 1)) delete sites[key];
  else sites[key] = ZoomCore.round(value);
  await ZoomCore.setSites(sites);
}

async function handleCommand(command) {
  const tab = await currentTab();
  if (!tab) return null;
  if (command === 'zoom-reset') return resetTab(tab);
  const now = await chrome.tabs.getZoom(tab.id);
  if (command === 'zoom-in') return setTabZoom(tab, ZoomCore.step(now, +1));
  if (command === 'zoom-out') return setTabZoom(tab, ZoomCore.step(now, -1));
  return null;
}

// ---------------------------------------------------------------- events
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.url || info.status === 'loading' || info.status === 'complete') applyZoom(tab).catch(() => {});
});
chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId).then(applyZoom).catch(() => {});
});
// Zoom changed with Ctrl + / -, Ctrl + mouse wheel or Chrome's menu: remember it for the site.
chrome.tabs.onZoomChange.addListener(async ({ tabId, newZoomFactor }) => {
  const settings = await ZoomCore.getSettings();
  if (!settings.remember) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  const key = ZoomCore.siteKey(tab?.url);
  if (key) await saveSiteZoom(key, newZoomFactor, settings);
});
chrome.commands.onCommand.addListener((command) => { handleCommand(command).catch((err) => console.warn('Editgoo: zoom command failed', err)); });
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const jobs = {
    set: () => chrome.tabs.get(msg.tabId).then((tab) => setTabZoom(tab, msg.factor)),
    reset: () => chrome.tabs.get(msg.tabId).then(resetTab),
    apply: () => chrome.tabs.get(msg.tabId).then(applyZoom),
  };
  const job = jobs[msg?.type];
  if (!job) return false;
  job().then((result) => sendResponse({ ok: true, result }), (err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});

// Exposed for the automated tests.
Object.assign(self, { handleCommand, applyZoom, resetTab, setTabZoom });
