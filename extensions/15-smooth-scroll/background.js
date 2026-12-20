'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
/* Smooth Scroll service worker.
   - Keeps the content script registered for the sites where the user turned smooth scrolling on (optional host
     permissions) and mirrors "all websites" access into storage (allSites) for the content script.
   - Keyboard command Alt+Shift+S starts/stops auto scroll on the current tab (the command grants activeTab). */
importScripts('js/site-access.js');

const SCRIPTS = [{ id: 'smooth-scroll', js: ['content/smooth.js'], runAt: 'document_start' }];
const syncScripts = SiteAccess.keepInSync(SCRIPTS);

const scriptable = (url) => /^(https?|file):/i.test(url || '') && !/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)/i.test(url);

async function syncAllSitesFlag() {
  const allSites = await SiteAccess.hasAll();
  await chrome.storage.local.set({ allSites });
  return allSites;
}

/** After access is granted, start the content script in already open tabs of those sites. */
async function injectIntoOpenTabs(origins = []) {
  if (!origins.length) return;
  const patterns = origins.includes('<all_urls>') ? ['http://*/*', 'https://*/*'] : origins;
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: patterns }); } catch { return; }
  for (const tab of tabs) chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/smooth.js'] }).catch(() => {});
}

chrome.runtime.onInstalled.addListener(() => { syncAllSitesFlag(); });
chrome.runtime.onStartup.addListener(() => { syncAllSitesFlag(); });
chrome.permissions.onAdded.addListener(async (permissions) => {
  await syncAllSitesFlag();
  injectIntoOpenTabs(permissions.origins);
});
chrome.permissions.onRemoved.addListener(() => { syncAllSitesFlag(); });

async function handleCommand(command, tab) {
  if (command !== 'toggle-auto-scroll') return null;
  if (!tab?.id) [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id || (tab.url && !scriptable(tab.url))) return null;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/smooth.js'] });
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => window.__egSmoothScroll.toggleAuto() });
    return res?.result ?? null;
  } catch (err) {
    console.warn('Editgoo Smooth Scroll: cannot run on this page', err?.message || err);
    return null;
  }
}
chrome.commands.onCommand.addListener((command, tab) => { handleCommand(command, tab); });

// Exported for tests (keyboard commands cannot be pressed through the DevTools protocol).
self.handleCommand = handleCommand;
self.syncScripts = syncScripts;
