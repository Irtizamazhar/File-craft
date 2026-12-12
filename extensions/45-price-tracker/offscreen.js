'use strict';
/* Offscreen document (reason DOM_PARSER): parses fetched product HTML with DOMParser. Scripts in the fetched page
   never run here (DOMParser creates an inert document). */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen' || msg.type !== 'parse') return false;
  try {
    const doc = new DOMParser().parseFromString(String(msg.html || ''), 'text/html');
    const result = self.PriceTools.extractPrice(doc, { selector: msg.selector, method: msg.method, live: false });
    sendResponse({ result, title: self.PriceTools.pageTitle(doc) });
  } catch (err) {
    sendResponse({ result: null, error: String(err && err.message || err) });
  }
  return false;
});
