/* Editgoo Tab Muter – service worker: keyboard shortcuts, badge with the number of tabs playing sound,
   and optional auto-mute for newly opened tabs (with an allow list of sites). */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/muter.js');

const OWN_ID = chrome.runtime.id;
const mutedByUs = (tab) => !!tab?.mutedInfo?.muted && tab.mutedInfo.reason === 'extension' && tab.mutedInfo.extensionId === OWN_ID;

// ---------------------------------------------------------------- actions (also used by the popup through messages)
async function currentTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

async function setMuted(tabId, muted) {
  forget(tabId); // a manual change wins over auto-mute
  return chrome.tabs.update(tabId, { muted });
}

async function toggleTab(tabId) {
  const tab = await chrome.tabs.get(tabId);
  return setMuted(tabId, !Muter.isMuted(tab));
}

/** Mutes every tab except keepId (all windows) and makes sure keepId itself can be heard. */
async function muteAllExcept(keepId) {
  const tabs = await chrome.tabs.query({});
  const jobs = [];
  for (const t of tabs) {
    if (t.id === keepId) { if (Muter.isMuted(t)) jobs.push(setMuted(t.id, false)); }
    else if (!Muter.isMuted(t)) jobs.push(setMuted(t.id, true));
  }
  await Promise.allSettled(jobs);
  return jobs.length;
}

async function unmuteAll() {
  const tabs = (await chrome.tabs.query({})).filter(Muter.isMuted);
  await Promise.allSettled(tabs.map((t) => setMuted(t.id, false)));
  return tabs.length;
}

async function handleCommand(command) {
  const tab = await currentTab();
  if (!tab) return;
  if (command === 'toggle-mute') await toggleTab(tab.id);
  else if (command === 'mute-others') await muteAllExcept(tab.id);
}

// ---------------------------------------------------------------- badge
async function updateBadge() {
  const settings = await Muter.getSettings();
  const playing = (await chrome.tabs.query({ audible: true })).filter(Muter.isPlaying).length;
  const text = settings.badge && playing ? String(playing) : '';
  await chrome.action.setBadgeBackgroundColor({ color: '#f04457' });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  await chrome.action.setBadgeText({ text });
  await chrome.action.setTitle({ title: playing ? `Editgoo Tab Muter – ${playing} tab${playing === 1 ? '' : 's'} playing sound` : 'Editgoo Tab Muter' });
  return playing;
}
let badgeTimer;
const scheduleBadge = () => { clearTimeout(badgeTimer); badgeTimer = setTimeout(() => updateBadge().catch(() => {}), 200); };

// ---------------------------------------------------------------- auto-mute
// Tabs opened while auto-mute is on, which the extension still controls (a manual change removes the tab).
const autoTabs = new Set();
const autoReady = chrome.storage.session.get('autoTabs')
  .then(({ autoTabs: saved = [] }) => saved.forEach((id) => autoTabs.add(id)))
  .catch(() => {});
const saveAuto = () => chrome.storage.session.set({ autoTabs: [...autoTabs] }).catch(() => {});
function forget(tabId) { if (autoTabs.delete(tabId)) saveAuto(); }

async function onTabCreated(tab) {
  scheduleBadge();
  const settings = await Muter.getSettings();
  if (!settings.autoMute) return false;
  await autoReady;
  autoTabs.add(tab.id);
  saveAuto();
  const url = tab.pendingUrl || tab.url || '';
  if (url && Muter.isAllowed(url, settings.allowList)) return false; // allowed site: leave it as it is
  await chrome.tabs.update(tab.id, { muted: true });
  return true;
}

/** A tracked tab moved to another page: allowed sites are unmuted, other sites muted again. */
async function onTabNavigated(tab) {
  await autoReady;
  if (!autoTabs.has(tab.id)) return;
  const settings = await Muter.getSettings();
  if (!settings.autoMute) return;
  const allowed = Muter.isAllowed(tab.url, settings.allowList);
  if (allowed && mutedByUs(tab)) await chrome.tabs.update(tab.id, { muted: false });
  else if (!allowed && !Muter.isMuted(tab)) await chrome.tabs.update(tab.id, { muted: true });
}

// ---------------------------------------------------------------- events
chrome.runtime.onInstalled.addListener(() => scheduleBadge());
chrome.runtime.onStartup.addListener(() => scheduleBadge());
chrome.commands.onCommand.addListener((command) => { handleCommand(command).catch((err) => console.warn('Editgoo: command failed', err)); });
chrome.tabs.onCreated.addListener((tab) => { onTabCreated(tab).catch((err) => console.warn('Editgoo: auto-mute failed', err)); });
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if ('audible' in info || info.mutedInfo) scheduleBadge();
  // Muted or unmuted with Chrome's own tab menu: the user decides from now on.
  if (info.mutedInfo && info.mutedInfo.reason === 'user') forget(tabId);
  if (info.url) onTabNavigated(tab).catch((err) => console.warn('Editgoo: auto-mute failed', err));
});
chrome.tabs.onRemoved.addListener((tabId) => { forget(tabId); scheduleBadge(); });
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.settings) scheduleBadge(); });

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const run = {
    toggle: () => toggleTab(msg.tabId),
    set: () => setMuted(msg.tabId, !!msg.muted),
    muteOthers: () => muteAllExcept(msg.tabId),
    unmuteAll: () => unmuteAll(),
  }[msg?.type];
  if (!run) return false;
  run().then((result) => sendResponse({ ok: true, result: result?.id ?? result }), (err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true; // async response
});

// Exposed for the automated tests (called through the service worker).
Object.assign(self, { handleCommand, updateBadge, muteAllExcept, unmuteAll, onTabCreated });
