/* Editgoo Clean Print – service worker. A toolbar click (activeTab) injects the clean-print toolbar into the
   current tab, or closes it when it is already open. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below

/** Chrome does not let extensions run scripts on its own pages, other extensions or the web store. */
function canScript(url) {
  if (!url || !/^(https?|file):/i.test(url)) return false;
  return !/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)/i.test(url);
}

function showBlocked(tabId) {
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#d52e43' });
  chrome.action.setBadgeText({ tabId, text: '!' });
  chrome.action.setTitle({ tabId, title: 'Clean Print cannot run on this page (Chrome blocks extensions on its own pages and the Web Store).' });
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    chrome.action.setTitle({ tabId, title: 'Editgoo Clean Print' }).catch(() => {});
  }, 6000);
}

async function toggleCleanPrint(tab) {
  if (!tab || tab.id === undefined || tab.id < 0) return { status: 'no-tab' };
  if (!canScript(tab.url)) { showBlocked(tab.id); return { status: 'blocked' }; }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/clean-print.js'] });
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => globalThis.__egCleanPrint.toggle() });
    return res?.result ?? { status: 'unknown' };
  } catch (err) {
    console.warn('Editgoo Clean Print: cannot run on this page.', err?.message || err);
    showBlocked(tab.id);
    return { status: 'blocked', error: String(err?.message || err) };
  }
}

chrome.action.onClicked.addListener((tab) => { toggleCleanPrint(tab); });

// Exposed for automated tests.
self.toggleCleanPrint = toggleCleanPrint;
