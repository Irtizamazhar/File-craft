/* Form Recovery service worker: registers the autosave page script for the sites you allowed, shows how many texts
   are saved for a page on the toolbar icon, and removes old text (after the days you chose, 500 entries at most). */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/site-access.js');

const DAY = 86400000;
const MAX_ENTRIES = 500;
const MAX_TOTAL_CHARS = 4000000;

self.syncContentScripts = SiteAccess.keepInSync([{
  id: 'form-recovery', js: ['js/sensitive.js', 'content/fields.js', 'content/recorder.js'], runAt: 'document_idle', allFrames: false,
}]);

/** Deletes entries older than the chosen number of days, then the oldest ones above the entry and size limits. */
async function prune(now = Date.now()) {
  const all = await chrome.storage.local.get(null);
  const days = Number(all['fr:settings']?.days) || 7;
  const cutoff = now - days * DAY;
  const changed = new Map();
  const entries = [];
  for (const [key, record] of Object.entries(all)) {
    if (!key.startsWith('fr:') || key === 'fr:settings' || !record || typeof record !== 'object') continue;
    record.fields = record.fields || {};
    for (const [fk, f] of Object.entries(record.fields)) {
      if (!f || !(f.updated >= cutoff)) { delete record.fields[fk]; changed.set(key, record); } else entries.push({ key, fk, updated: f.updated, size: String(f.value || '').length });
    }
    if (!Object.keys(record.fields).length) changed.set(key, record);
  }
  entries.sort((a, b) => b.updated - a.updated); // newest first
  let total = 0;
  let kept = 0;
  for (const e of entries) {
    total += e.size;
    if (kept < MAX_ENTRIES && total <= MAX_TOTAL_CHARS) { kept++; continue; }
    delete all[e.key].fields[e.fk];
    changed.set(e.key, all[e.key]);
  }
  const remove = [];
  const set = {};
  for (const [key, record] of changed) if (Object.keys(record.fields).length) set[key] = record; else remove.push(key);
  if (remove.length) await chrome.storage.local.remove(remove);
  if (Object.keys(set).length) await chrome.storage.local.set(set);
  return { kept, pages: Object.keys(set).length, removedPages: remove.length };
}

function schedulePrune() {
  chrome.alarms.create('fr-prune', { periodInMinutes: 60 });
  prune().catch(() => {});
}
chrome.runtime.onInstalled.addListener(schedulePrune);
chrome.runtime.onStartup.addListener(schedulePrune);
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'fr-prune') prune().catch(() => {}); });

let capTimer = 0;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !Object.keys(changes).some((k) => k.startsWith('fr:'))) return;
  clearTimeout(capTimer);
  capTimer = setTimeout(() => prune().catch(() => {}), 4000);
});

/** Toolbar badge: number of saved texts for the page in that tab (reported by the page script). */
function handleMessage(msg, sender) {
  if (msg?.type !== 'fr-count' || !sender.tab?.id) return false;
  chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#f04457' });
  chrome.action.setBadgeText({ tabId: sender.tab.id, text: msg.count ? String(Math.min(msg.count, 99)) : '' });
  return false;
}
chrome.runtime.onMessage.addListener(handleMessage);

Object.assign(self, { prune, handleMessage });
