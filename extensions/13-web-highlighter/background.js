/* Web Highlighter service worker: right-click menu and keyboard shortcut (both use activeTab), and the registered
   page script for the sites where you turned on automatic restore. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/site-access.js');

const COLORS = [['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['pink', 'Pink'], ['purple', 'Purple']];

self.syncContentScripts = SiteAccess.keepInSync([{ id: 'highlighter', js: ['content/highlighter.js'], css: ['content/highlighter.css'], runAt: 'document_idle' }]);

function buildMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'hl-parent', title: 'Highlight with Editgoo', contexts: ['selection'] });
    for (const [id, name] of COLORS) chrome.contextMenus.create({ id: `hl-color:${id}`, parentId: 'hl-parent', title: name, contexts: ['selection'] });
  });
}
chrome.runtime.onInstalled.addListener(buildMenus);

/** Adds the page script (and its styles) once; if it is already there this only re-reads the saved highlights. */
async function ensureInjected(tabId) {
  const [{ result: present }] = await chrome.scripting.executeScript({ target: { tabId }, func: () => !!window.__egHL });
  if (present) return;
  await chrome.scripting.insertCSS({ target: { tabId }, files: ['content/highlighter.css'] });
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content/highlighter.js'] });
}

async function highlightInTab(tabId, color) {
  try {
    await ensureInjected(tabId);
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func: (c) => window.__egHL.highlightSelection(c), args: [color] });
    return result || { error: 'no-selection' };
  } catch (err) {
    return { error: 'blocked', message: String(err?.message || err) };
  }
}

async function handleMenuClick(info, tab) {
  if (!tab?.id || !String(info.menuItemId).startsWith('hl-color:')) return null;
  return highlightInTab(tab.id, String(info.menuItemId).slice('hl-color:'.length));
}

async function handleCommand(command, tab) {
  if (command !== 'highlight-selection' || !tab?.id) return null;
  const { 'hl:settings': settings } = await chrome.storage.local.get('hl:settings');
  return highlightInTab(tab.id, settings?.lastColor || 'yellow');
}

chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab); });
chrome.commands.onCommand.addListener((command, tab) => { handleCommand(command, tab); });

Object.assign(self, { ensureInjected, highlightInTab, handleMenuClick, handleCommand, buildMenus });
