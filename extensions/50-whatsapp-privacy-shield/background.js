'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
/* WhatsApp Privacy Shield service worker: the Alt+Shift+P command turns privacy mode on or off (a setting in
   chrome.storage.local that the content script follows), and the toolbar badge shows OFF while it is off. */

async function showState() {
  const { enabled = true } = await chrome.storage.local.get('enabled');
  await chrome.action.setBadgeBackgroundColor({ color: '#586074' });
  await chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
}

async function handleCommand(command) {
  if (command !== 'toggle-privacy') return null;
  const { enabled = true } = await chrome.storage.local.get('enabled');
  await chrome.storage.local.set({ enabled: !enabled });
  return !enabled;
}

chrome.commands.onCommand.addListener((command) => { handleCommand(command); });
chrome.runtime.onInstalled.addListener(() => { showState(); });
chrome.runtime.onStartup.addListener(() => { showState(); });
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.enabled) showState(); });

// Exported for tests (keyboard commands cannot be pressed through the DevTools protocol).
self.handleCommand = handleCommand;
