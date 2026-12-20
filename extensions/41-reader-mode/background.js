/* Editgoo Reader Mode – service worker. The toolbar icon (or Alt+Shift+R) opens or closes the reading view
   in the current tab. activeTab gives access to that tab only, at the moment of the click. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below

function canScript(url) {
  if (!url || !/^(https?|file):/i.test(url)) return false;
  return !/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)/i.test(url);
}

function showBlocked(tabId) {
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#d52e43' });
  chrome.action.setBadgeText({ tabId, text: '!' });
  chrome.action.setTitle({ tabId, title: 'Reader Mode cannot run on this page (Chrome blocks extensions on its own pages and the Web Store).' });
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    chrome.action.setTitle({ tabId, title: 'Editgoo Reader Mode' }).catch(() => {});
  }, 6000);
}

async function toggleReader(tab) {
  if (!tab || tab.id === undefined || tab.id < 0) return { status: 'no-tab' };
  if (!canScript(tab.url)) { showBlocked(tab.id); return { status: 'blocked' }; }
  const target = { tabId: tab.id };
  try {
    const [probe] = await chrome.scripting.executeScript({ target, func: () => !!globalThis.__egReader });
    if (!probe?.result) await chrome.scripting.executeScript({ target, files: ['lib/Readability.js', 'content/reader.js'] });
    const [res] = await chrome.scripting.executeScript({ target, func: () => globalThis.__egReader.toggle() });
    return res?.result ?? { status: 'unknown' };
  } catch (err) {
    console.warn('Editgoo Reader Mode: cannot run on this page.', err?.message || err);
    showBlocked(tab.id);
    return { status: 'blocked', error: String(err?.message || err) };
  }
}

chrome.action.onClicked.addListener((tab) => { toggleReader(tab); });

// Exposed for automated tests.
self.toggleReader = toggleReader;
