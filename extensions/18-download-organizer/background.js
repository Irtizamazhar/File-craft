/* Editgoo Download Organizer – service worker. Suggests a folder + file name for every new download. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/rules.js');

async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...DO.DEFAULT_SETTINGS, ...(settings || {}) };
}

chrome.runtime.onInstalled.addListener(async () => {
  const { settings } = await chrome.storage.local.get('settings');
  if (!settings) await chrome.storage.local.set({ settings: DO.DEFAULT_SETTINGS });
});

// Where each download was sorted (shown in the popup). Kept small; writes are chained so parallel downloads do not
// overwrite each other's entries.
let logChain = Promise.resolve();
function remember(id, result) {
  logChain = logChain.then(async () => {
    const { log = {} } = await chrome.storage.local.get('log');
    log[id] = { path: result.filename, category: result.category, site: result.site, rule: result.rule, at: Date.now() };
    const ids = Object.keys(log).sort((a, b) => log[b].at - log[a].at);
    for (const old of ids.slice(300)) delete log[old];
    await chrome.storage.local.set({ log });
  }).catch((err) => console.warn('Editgoo Downloads: could not save the log', err && err.message));
  return logChain;
}

/** Chrome asks every extension with this listener for a file name; we answer once (async → return true). */
function onDeterminingFilename(item, suggest) {
  getSettings().then((settings) => {
    if (!settings.enabled) { suggest(); return; }
    let result;
    try { result = DO.buildPath(item, settings, new Date()); } catch (err) { console.warn('Editgoo Downloads:', err && err.message); }
    if (!result) { suggest(); return; }
    suggest({ filename: result.filename, conflictAction: 'uniquify' });
    remember(item.id, result);
  }, () => suggest());
  return true;
}
chrome.downloads.onDeterminingFilename.addListener(onDeterminingFilename);

chrome.downloads.onErased.addListener((id) => {
  logChain = logChain.then(async () => {
    const { log = {} } = await chrome.storage.local.get('log');
    if (log[id]) { delete log[id]; await chrome.storage.local.set({ log }); }
  }).catch(() => {});
});

self.onDeterminingFilename = onDeterminingFilename; // for tests
