/* Form Filler service worker: the right-click "Fill this form" item and the Alt+Shift+F shortcut.
   Both are user actions, so Chrome grants activeTab for that tab; nothing runs on pages otherwise. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/sensitive.js', 'js/profile-core.js');

const MENU_ID = 'ff-fill';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ID, title: 'Fill this form with Editgoo Form Filler', contexts: ['editable'] });
  });
});

async function badge(tabId, text, color) {
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color });
    await chrome.action.setBadgeText({ tabId, text });
    setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}), 4000);
  } catch { /* the tab may be gone */ }
}

/** Fills the page in tabId with the given (or default) profile. Exported for tests. */
async function fillTab(tabId, profileId) {
  const { profiles, defaultId, settings } = await FF.load();
  const profile = profiles.find((p) => p.id === (profileId || defaultId)) || profiles[0];
  if (!profile) { await badge(tabId, '?', '#9a5b00'); return { error: 'no-profile' }; }
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['js/sensitive.js', 'content/filler.js'] });
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: (data, options) => window.__egFormFiller.fill(data, options),
      args: [FF.fillData(profile), { overwrite: !!settings.overwrite }],
    });
    await badge(tabId, String(result.filled), result.filled ? '#16813b' : '#586074');
    return result;
  } catch (err) {
    await badge(tabId, '!', '#c8283c');
    return { error: String(err?.message || err) };
  }
}

function handleMenuClick(info, tab) {
  if (info?.menuItemId !== MENU_ID || tab?.id === undefined) return Promise.resolve(null);
  return fillTab(tab.id);
}

function handleCommand(command, tab) {
  if (command !== 'fill-form' || tab?.id === undefined) return Promise.resolve(null);
  return fillTab(tab.id);
}

chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab); });
chrome.commands.onCommand.addListener((command, tab) => { handleCommand(command, tab); });
Object.assign(self, { fillTab, handleMenuClick, handleCommand });
