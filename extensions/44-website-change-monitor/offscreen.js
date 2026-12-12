'use strict';
/* Offscreen document (reason DOM_PARSER): turns downloaded HTML into the watched text. DOMParser documents are inert:
   the page's scripts never run here. */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen' || msg.type !== 'text') return false;
  try {
    const doc = new DOMParser().parseFromString(String(msg.html || ''), 'text/html');
    const r = self.Monitor.watchedText(doc, msg.selector || '');
    sendResponse({ ...r, title: (doc.title || '').trim() });
  } catch (err) {
    sendResponse({ ok: false, reason: String(err && err.message || err), text: '' });
  }
  return false;
});
