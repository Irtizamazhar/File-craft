/* Editgoo History Cleaner – service worker: scheduled cleanup (only when the user turned it on). */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/cleaner.js');
const ALARM = 'auto-clean';

async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...HC.DEFAULTS, ...(settings || {}) };
}
const hasHistory = () => chrome.permissions.contains({ permissions: ['history'] });

/** Delete history older than N days except kept sites. opts.now lets tests simulate a later date. */
async function runAutoClean(opts = {}) {
  const settings = await getSettings();
  if (!opts.force && !settings.autoClean) return null;
  if (!(await hasHistory())) return null;
  const result = await HC.autoClean({ days: settings.autoDays, whitelist: settings.whitelist, now: opts.now ?? Date.now() });
  await chrome.storage.local.set({ lastRun: { at: Date.now(), removed: result.removed, kept: result.kept } });
  return result;
}

async function ensureAlarm() {
  const settings = await getSettings();
  if (settings.autoClean) {
    const existing = await chrome.alarms.get(ALARM);
    if (!existing) await chrome.alarms.create(ALARM, { delayInMinutes: 1, periodInMinutes: 360 });
  } else {
    await chrome.alarms.clear(ALARM);
  }
}

chrome.runtime.onInstalled.addListener(ensureAlarm);
chrome.runtime.onStartup.addListener(async () => { await ensureAlarm(); await runAutoClean(); });
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === ALARM) runAutoClean(); });
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.settings) ensureAlarm(); });

self.runAutoClean = runAutoClean; // for tests
self.ensureAlarm = ensureAlarm;
