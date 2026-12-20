'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
/* Keyword Blocker service worker: keeps the content script registered for the sites the user allowed ("always on"),
   starts it in open tabs right after access is granted, and shows the hidden-post count on the toolbar badge. */
importScripts('js/site-access.js');

SiteAccess.keepInSync([{ id: 'keyword-blocker', js: ['content/blocker.js'], runAt: 'document_start' }]);

async function injectIntoOpenTabs(origins = []) {
  if (!origins.length) return;
  const patterns = origins.includes('<all_urls>') ? ['http://*/*', 'https://*/*'] : origins;
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: patterns }); } catch { return; }
  for (const tab of tabs) chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/blocker.js'] }).catch(() => {});
}
chrome.permissions.onAdded.addListener((permissions) => { injectIntoOpenTabs(permissions.origins); });

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'kb-count' || !sender.tab?.id) return;
  const n = Math.max(0, Number(message.count) || 0);
  chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#f04457' }).catch(() => {});
  chrome.action.setBadgeText({ tabId: sender.tab.id, text: n ? String(Math.min(n, 999)) : '' }).catch(() => {});
});
