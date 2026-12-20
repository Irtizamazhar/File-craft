/* Editgoo Case Converter – service worker: right-click menu "Convert case" on selections and text fields. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/convert.js');

const PARENT_ID = 'eg-case';
const CONTEXTS = ['selection', 'editable'];

function createMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: PARENT_ID, title: 'Convert case', contexts: CONTEXTS });
    for (const item of self.EGCase.CASES) {
      chrome.contextMenus.create({ id: `case:${item.id}`, parentId: PARENT_ID, title: item.label, contexts: CONTEXTS });
    }
  });
}

/**
 * Context-menu click: inject the converter into the frame that was right-clicked and apply the case there.
 * The click grants activeTab for this tab, so no host permission is needed.
 */
async function handleMenuClick(info, tab) {
  const match = /^case:(\w+)$/.exec(String(info.menuItemId || ''));
  if (!match || !tab || tab.id === undefined || tab.id < 0) return { status: 'ignored' };
  const caseId = match[1];
  const target = { tabId: tab.id };
  if (info.frameId) target.frameIds = [info.frameId];
  try {
    await chrome.scripting.executeScript({ target, files: ['js/convert.js', 'content/apply-case.js'] });
    const [res] = await chrome.scripting.executeScript({ target, func: (id) => globalThis.__egCaseApply(id), args: [caseId] });
    return res?.result ?? { status: 'unknown' };
  } catch (err) {
    // Chrome blocks extensions on its own pages, the Web Store and some embedded frames.
    console.warn('Editgoo Case Converter: cannot run on this page.', err?.message || err);
    return { status: 'blocked', error: String(err?.message || err) };
  }
}

chrome.runtime.onInstalled.addListener(createMenus);
chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab); });

// Exposed for automated tests (the native context menu cannot be clicked by test tools).
self.handleMenuClick = handleMenuClick;
