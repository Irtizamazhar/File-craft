'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
// Context menu: "QR code for this page / link / selected text". The choice is handed to the popup through
// chrome.storage.session (memory only, cleared when the browser closes), then the popup is opened.

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'qr-page', title: 'QR code for this page', contexts: ['page'] });
    chrome.contextMenus.create({ id: 'qr-link', title: 'QR code for this link', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'qr-selection', title: 'QR code for the selected text', contexts: ['selection'] });
  });
});

async function handleMenuClick(info, tab) {
  let pending;
  if (info.menuItemId === 'qr-link' && info.linkUrl) pending = { mode: 'url', text: info.linkUrl };
  else if (info.menuItemId === 'qr-selection' && info.selectionText) pending = { mode: 'text', text: info.selectionText };
  else pending = { mode: 'page', text: info.pageUrl || tab?.url || '', title: tab?.title || '' };
  const saved = chrome.storage.session.set({ pending: { ...pending, at: Date.now() } });
  try {
    // Storage calls are handled in order, so the popup's read sees the value written above.
    await chrome.action.openPopup(tab?.windowId ? { windowId: tab.windowId } : undefined);
  } catch {
    // openPopup can fail (no focused window, older Chrome): show the same UI in a small window instead.
    await saved;
    await chrome.windows.create({ url: chrome.runtime.getURL('popup.html?window=1'), type: 'popup', width: 390, height: 680 });
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab).catch((err) => console.warn('Editgoo QR:', err)); });
self.handleMenuClick = handleMenuClick; // for tests
