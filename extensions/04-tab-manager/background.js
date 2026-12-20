/* Editgoo Tab Manager – service worker. Runs the actions that open or focus another window (restoring a saved
   set, moving tabs to a new window): a popup closes as soon as focus leaves it, which would stop the work halfway. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/tabs-core.js');

async function restoreSaved(id, target) {
  const { sets = [] } = await chrome.storage.local.get('sets');
  const set = sets.find((s) => s.id === id);
  if (!set) throw new Error('This saved set no longer exists.');
  // Window sets open in a new window; group sets are added to the window you are in.
  let where = target;
  if (!where) {
    if (set.kind === 'group') where = (await chrome.windows.getLastFocused({ windowTypes: ['normal'] })).id;
    else where = 'new';
  }
  return TabCore.restoreSet(set, where);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  let job = null;
  if (msg?.type === 'restore') job = restoreSaved(msg.id, msg.target);
  else if (msg?.type === 'moveToNewWindow') job = TabCore.moveToNewWindow(msg.tabIds || []);
  if (!job) return false;
  job.then((result) => sendResponse({ ok: true, result }), (err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});

// Exposed for the automated tests.
self.restoreSaved = restoreSaved;
