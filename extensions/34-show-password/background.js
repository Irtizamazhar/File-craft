/* Editgoo Show Password – service worker: keyboard shortcut + "always on" content scripts for granted sites. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/site-access.js', 'js/actions.js');

// Sites where the user turned "always on" get the content script (eye buttons only; nothing is revealed on its own).
// Syncs are chained so two events arriving together (install + permission change) cannot race each other.
const SCRIPTS = [{ id: 'eye-buttons', js: ['content/show-password.js'], runAt: 'document_idle', allFrames: true }];
let syncChain = Promise.resolve();
function syncScripts() {
  syncChain = syncChain
    .then(() => SiteAccess.syncContentScripts(SCRIPTS))
    .catch((err) => console.warn('Editgoo Show Password: content script sync failed', err && err.message));
  return syncChain;
}
chrome.runtime.onInstalled.addListener(syncScripts);
chrome.runtime.onStartup.addListener(syncScripts);
chrome.permissions.onAdded.addListener(syncScripts);
chrome.permissions.onRemoved.addListener(syncScripts);
self.syncScripts = syncScripts;

const DEFAULTS = { eyeButtons: true, hideOnSubmit: true, hideOnBlur: false, hideAfter: 0 };
chrome.runtime.onInstalled.addListener(async () => {
  const { settings } = await chrome.storage.local.get('settings');
  await chrome.storage.local.set({ settings: { ...DEFAULTS, ...(settings || {}) } });
});

const canScript = (url) => /^(https?|file):/i.test(url || '')
  && !/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)/i.test(url);

/** Keyboard shortcut (grants activeTab for the current tab). Exported on self for tests. */
async function handleCommand(command, tab) {
  if (command !== 'toggle-passwords') return null;
  if (!tab) [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab || !tab.id || (tab.url && !canScript(tab.url))) return null;
  try {
    return await ShowPassword.toggle(tab.id);
  } catch (err) {
    console.warn('Editgoo Show Password: cannot run on this page.', err && err.message);
    return null;
  }
}
chrome.commands.onCommand.addListener(handleCommand);
self.handleCommand = handleCommand;
