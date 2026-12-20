/* Editgoo Session Manager – service worker: rolling auto-saves (timer + shortly after tab changes), keeps the
   last auto-save as "Before last close" when Chrome starts, and restores sessions (new windows close the popup). */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/session-core.js');

// ---------------------------------------------------------------- auto-save
async function autoSave() {
  const { settings } = await SessionCore.getAll();
  if (!(settings.autosaveMinutes > 0)) return null; // auto-save is off
  const windows = await SessionCore.capture('all');
  if (!windows.length) return null;
  const now = Date.now();
  const snap = { id: SessionCore.newId(), name: 'Auto-save', kind: 'auto', scope: 'all', createdAt: now, updatedAt: now, windows };
  const { autosaves = [] } = await chrome.storage.local.get('autosaves');
  if (autosaves[0] && SessionCore.fingerprint(autosaves[0]) === SessionCore.fingerprint(snap)) {
    autosaves[0] = { ...autosaves[0], windows, updatedAt: now }; // nothing changed: refresh the newest one
  } else {
    autosaves.unshift(snap);
  }
  await chrome.storage.local.set({ autosaves: autosaves.slice(0, SessionCore.MAX_AUTOSAVES) });
  return autosaves[0];
}

let saveTimer;
function autoSaveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => autoSave().catch((err) => console.warn('Editgoo: auto-save failed', err)), 8000);
}

async function scheduleAlarm() {
  const { settings } = await SessionCore.getAll();
  await chrome.alarms.clear('autosave');
  if (settings.autosaveMinutes > 0) await chrome.alarms.create('autosave', { periodInMinutes: Math.max(1, settings.autosaveMinutes) });
}

async function handleAlarm(alarm) {
  if (alarm.name === 'autosave') return autoSave();
  return null;
}

// ---------------------------------------------------------------- browser start: offer the previous session
async function handleStartup() {
  const { autosaves = [] } = await chrome.storage.local.get('autosaves');
  const last = autosaves[0];
  if (last && SessionCore.countTabs(last) > 0) {
    await chrome.storage.local.set({ previous: { ...last, id: 'previous', name: 'Before last close', kind: 'previous' }, previousSeen: false });
    await chrome.action.setBadgeBackgroundColor({ color: '#f04457' });
    await chrome.action.setBadgeText({ text: '1' });
    await chrome.action.setTitle({ title: 'Editgoo Sessions – your previous session can be restored' });
  }
  await scheduleAlarm();
}

// ---------------------------------------------------------------- restore
async function restoreFrom(source, id, windowIndex = null) {
  const session = await SessionCore.find(source, id);
  if (!session) throw new Error('This session no longer exists.');
  const { settings } = await SessionCore.getAll();
  if (source === 'previous') await clearPreviousNotice();
  return SessionCore.restore(session, { lazy: settings.lazy, windowIndex });
}

async function clearPreviousNotice() {
  await chrome.storage.local.set({ previousSeen: true });
  await chrome.action.setBadgeText({ text: '' });
  await chrome.action.setTitle({ title: 'Editgoo Sessions' });
}

// ---------------------------------------------------------------- events
chrome.runtime.onInstalled.addListener(() => { scheduleAlarm().catch(() => {}); autoSaveSoon(); });
chrome.runtime.onStartup.addListener(() => { handleStartup().catch((err) => console.warn('Editgoo: startup failed', err)); });
chrome.alarms.onAlarm.addListener((alarm) => { handleAlarm(alarm).catch((err) => console.warn('Editgoo: auto-save failed', err)); });
for (const ev of [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onMoved, chrome.tabs.onAttached, chrome.tabs.onDetached, chrome.tabGroups.onUpdated]) {
  ev.addListener(() => autoSaveSoon());
}
chrome.tabs.onUpdated.addListener((id, info) => { if (info.url || 'pinned' in info || 'groupId' in info) autoSaveSoon(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) scheduleAlarm().catch(() => {});
});
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  let job = null;
  if (msg?.type === 'restore') job = restoreFrom(msg.source, msg.id, Number.isInteger(msg.windowIndex) ? msg.windowIndex : null);
  else if (msg?.type === 'dismissPrevious') job = clearPreviousNotice();
  if (!job) return false;
  job.then((result) => sendResponse({ ok: true, result }), (err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});

// Exposed for the automated tests.
Object.assign(self, { autoSave, handleAlarm, handleStartup, restoreFrom });
