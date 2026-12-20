'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
/* Page Customizer service worker.
   Keeps the content script registered for the sites where the user turned on "apply automatically" (optional host
   permissions), so saved settings are applied at document_start on every visit. Nothing else runs in the background. */
importScripts('js/site-access.js');

const SCRIPTS = [{ id: 'page-customizer', js: ['content/customizer.js'], runAt: 'document_start' }];
SiteAccess.keepInSync(SCRIPTS);

/** When access is granted, start the content script in tabs of that site that are already open. */
async function injectIntoOpenTabs(origins = []) {
  if (!origins.length) return;
  const patterns = origins.includes('<all_urls>') ? ['http://*/*', 'https://*/*'] : origins;
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: patterns }); } catch { return; }
  for (const tab of tabs) {
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/customizer.js'] }).catch(() => {});
  }
}
chrome.permissions.onAdded.addListener((permissions) => { injectIntoOpenTabs(permissions.origins); });
self.injectIntoOpenTabs = injectIntoOpenTabs;
