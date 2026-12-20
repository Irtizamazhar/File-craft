'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
// Toolbar click opens the resizer page. Right-click on an image → "Resize or compress this image" opens the page
// with that image. The image address is handed over through chrome.storage.session (memory only).
const PAGE = 'pages/resizer.html';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'resize-image', title: 'Resize or compress this image', contexts: ['image'] });
  });
});

/** Opens the resizer page next to the current tab (or focuses it if it is already open and nothing is pending). */
async function openPage(query = '', openerTab) {
  const base = chrome.runtime.getURL(PAGE);
  if (!query) {
    // Our own open pages (no "tabs" permission needed).
    const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
    const existing = contexts.find((c) => c.documentUrl?.startsWith(base) && c.tabId >= 0);
    if (existing) {
      const t = await chrome.tabs.update(existing.tabId, { active: true });
      await chrome.windows.update(t.windowId, { focused: true });
      return t;
    }
  }
  const props = { url: `${base}${query}` };
  if (openerTab?.id >= 0) { props.index = openerTab.index + 1; props.openerTabId = openerTab.id; props.windowId = openerTab.windowId; }
  return chrome.tabs.create(props);
}

async function handleMenuClick(info, tab) {
  if (info.menuItemId !== 'resize-image' || !info.srcUrl) return null;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    await chrome.storage.session.set({ [`pending:${id}`]: { src: info.srcUrl, pageUrl: info.pageUrl || tab?.url || '' } });
  } catch {
    // Very large data: URLs do not fit in session storage (10 MB).
    return openPage(`?error=too-large`, tab);
  }
  return openPage(`?pending=${encodeURIComponent(id)}`, tab);
}

chrome.action.onClicked.addListener((tab) => { openPage('', tab).catch((err) => console.warn('Editgoo resizer:', err)); });
chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab).catch((err) => console.warn('Editgoo resizer:', err)); });
self.handleMenuClick = handleMenuClick; // for tests
