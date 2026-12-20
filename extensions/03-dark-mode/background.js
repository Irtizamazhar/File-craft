'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
/* Dark Mode service worker.
   Registers the content script at document_start for every host the user allowed (one site or all sites, optional
   host permissions), minus the sites the user turned off (excludeMatches), so dark pages load without a white flash.
   Mirrors "all websites" access into storage (allSites) for the content script. */
importScripts('js/site-access.js');

const SCRIPT_ID = 'dark-mode';

async function syncRegistration() {
  const [granted, { sites = {} }] = await Promise.all([SiteAccess.granted(), chrome.storage.local.get('sites')]);
  const allSites = granted.includes(SiteAccess.ALL);
  await chrome.storage.local.set({ allSites });
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
  if (!granted.length) return null;
  const excludeMatches = Object.entries(sites)
    .filter(([host, state]) => state === 'off' && /^[a-z0-9.-]+$/i.test(host))
    .map(([host]) => `*://${host}/*`);
  const script = { id: SCRIPT_ID, js: ['content/dark.js'], matches: granted, runAt: 'document_start', allFrames: false, persistAcrossSessions: true };
  if (excludeMatches.length) script.excludeMatches = excludeMatches;
  await chrome.scripting.registerContentScripts([script]);
  return script;
}
let syncing = Promise.resolve();
const sync = () => (syncing = syncing.then(syncRegistration).catch((err) => console.warn('Editgoo Dark Mode: sync failed', err)));

/** After access is granted, apply to tabs of those sites that are already open. */
async function injectIntoOpenTabs(origins = []) {
  if (!origins.length) return;
  const patterns = origins.includes(SiteAccess.ALL) ? ['http://*/*', 'https://*/*'] : origins;
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: patterns }); } catch { return; }
  for (const tab of tabs) chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/dark.js'] }).catch(() => {});
}

chrome.runtime.onInstalled.addListener(sync);
chrome.runtime.onStartup.addListener(sync);
chrome.permissions.onAdded.addListener(async (permissions) => { await sync(); injectIntoOpenTabs(permissions.origins); });
chrome.permissions.onRemoved.addListener(sync);
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.sites) sync(); });

self.syncDarkModeScripts = sync; // for tests (a different name: top-level function declarations live on self)
