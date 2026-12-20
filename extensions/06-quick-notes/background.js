/* Quick Notes service worker: only the "Add selection to Quick Notes" context-menu item.
   The selected text arrives in info.selectionText, so the extension never reads the page itself. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/notes-core.js');

const MENU_ID = 'qn-add-selection';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ID, title: 'Add selection to Quick Notes', contexts: ['selection'] });
  });
});

/** Creates a note from the selected text. Returns the new note (exported for tests). */
async function handleMenuClick(info) {
  if (!info || info.menuItemId !== MENU_ID) return null;
  const text = String(info.selectionText || '').trim();
  if (!text) return null;
  const source = /^https?:/i.test(info.pageUrl || '') ? info.pageUrl : '';
  const note = QN.create(text, { source, tags: ['clipped'] });
  await chrome.storage.local.set({ [QN.key(note.id)]: note });
  // Short confirmation on the toolbar icon.
  try {
    await chrome.action.setBadgeBackgroundColor({ color: '#16813b' });
    await chrome.action.setBadgeText({ text: '+1' });
    setTimeout(() => chrome.action.setBadgeText({ text: '' }).catch(() => {}), 2500);
  } catch { /* badge is cosmetic */ }
  return note;
}

chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab).catch((err) => console.warn('Quick Notes:', err)); });
self.handleMenuClick = handleMenuClick;
