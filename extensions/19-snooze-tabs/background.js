/* Editgoo Snooze Tabs – service worker: snoozes tabs and links, reopens them when their alarm fires
   (and reopens overdue tabs when Chrome starts), shows a notification, and provides the right-click menu. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/snooze.js');

const MENU_PRESETS = [
  { id: 'later', title: 'Later today' },
  { id: 'evening', title: 'This evening' },
  { id: 'tomorrow', title: 'Tomorrow morning' },
  { id: 'weekend', title: 'This weekend' },
  { id: 'week', title: 'Next week' },
];

// ---------------------------------------------------------------- snooze
/** Saves the tab, then closes it (opening a new tab first when it is the last tab of its window). */
async function snoozeTab(tab, wakeAt) {
  const item = await Snooze.add(tab, wakeAt);
  if (tab.id !== undefined) {
    const siblings = await chrome.tabs.query({ windowId: tab.windowId }).catch(() => []);
    if (siblings.length <= 1) await chrome.tabs.create({ windowId: tab.windowId, active: false }).catch(() => {});
    await chrome.tabs.remove(tab.id).catch(() => {});
  }
  return item;
}

// ---------------------------------------------------------------- wake
async function openTab(url) {
  try {
    return await chrome.tabs.create({ url, active: false });
  } catch {
    const win = await chrome.windows.create({ url, focused: false }); // no browser window is open
    return win?.tabs?.[0];
  }
}

async function notify(opened) {
  const settings = await Snooze.getSettings();
  if (!settings.notify || !opened.length) return;
  const first = opened[0].item;
  const id = `editgoo-snooze-${Date.now()}`;
  let host = '';
  try { host = new URL(first.url).hostname; } catch { /* keep empty */ }
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: opened.length === 1 ? 'Snoozed tab is back' : `${opened.length} snoozed tabs are back`,
    message: opened.length === 1 ? first.title : `${first.title} and ${opened.length - 1} more`,
    contextMessage: host,
    priority: 0,
  }, () => void chrome.runtime.lastError);
  const { notes = {} } = await chrome.storage.session.get('notes');
  notes[id] = opened[0].tabId;
  await chrome.storage.session.set({ notes });
}

/** Reopens the given snoozed items (removing them from the list first, so nothing opens twice). */
async function wakeItems(items) {
  if (!items.length) return [];
  const ids = new Set(items.map((i) => i.id));
  await Snooze.setItems((await Snooze.getItems()).filter((i) => !ids.has(i.id)));
  const opened = [];
  for (const item of items) {
    await chrome.alarms.clear(Snooze.alarmName(item.id));
    const tab = await openTab(item.url).catch((err) => { console.warn('Editgoo: could not reopen', item.url, err); return null; });
    opened.push({ item, tabId: tab?.id });
  }
  await notify(opened);
  return opened;
}

async function wakeDue() {
  const now = Date.now();
  return wakeItems((await Snooze.getItems()).filter((i) => i.wakeAt <= now + 1000));
}

async function handleAlarm(alarm) {
  if (alarm.name === 'check-due') return wakeDue();
  if (!alarm.name.startsWith('snooze-')) return [];
  const id = alarm.name.slice('snooze-'.length);
  const item = (await Snooze.getItems()).find((i) => i.id === id);
  return item ? wakeItems([item]) : [];
}

/** Alarms may be cleared when Chrome restarts or the extension updates: recreate them and reopen overdue tabs. */
async function syncAlarms() {
  const now = Date.now();
  for (const item of await Snooze.getItems()) if (item.wakeAt > now) await Snooze.schedule(item);
  await chrome.alarms.create('check-due', { periodInMinutes: 5 }); // safety net in case an alarm was lost
  return wakeDue();
}

// ---------------------------------------------------------------- right-click menu
function createMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'link', title: 'Snooze this link', contexts: ['link'], targetUrlPatterns: ['http://*/*', 'https://*/*'] });
    chrome.contextMenus.create({ id: 'page', title: 'Snooze this tab', contexts: ['page'], documentUrlPatterns: ['http://*/*', 'https://*/*'] });
    for (const p of MENU_PRESETS) {
      chrome.contextMenus.create({ id: `link:${p.id}`, parentId: 'link', title: p.title, contexts: ['link'] });
      chrome.contextMenus.create({ id: `page:${p.id}`, parentId: 'page', title: p.title, contexts: ['page'] });
    }
  });
}

async function handleMenuClick(info, tab) {
  const [kind, presetId] = String(info.menuItemId).split(':');
  const preset = Snooze.presets(new Date(), await Snooze.getSettings()).find((p) => p.id === presetId);
  if (!preset) return null;
  if (kind === 'link') {
    return Snooze.add({ url: info.linkUrl, title: info.selectionText || info.linkUrl }, preset.when);
  }
  if (kind === 'page' && tab) {
    return snoozeTab({ id: tab.id, windowId: tab.windowId, url: tab.url || info.pageUrl, title: tab.title, favIconUrl: tab.favIconUrl }, preset.when);
  }
  return null;
}

// ---------------------------------------------------------------- events (registered synchronously at top level)
chrome.runtime.onInstalled.addListener(() => { createMenus(); syncAlarms().catch((err) => console.warn('Editgoo: sync failed', err)); });
chrome.runtime.onStartup.addListener(() => { syncAlarms().catch((err) => console.warn('Editgoo: sync failed', err)); });
chrome.alarms.onAlarm.addListener((alarm) => { handleAlarm(alarm).catch((err) => console.warn('Editgoo: wake failed', err)); });
chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab).catch((err) => console.warn('Editgoo: snooze failed', err)); });
chrome.notifications.onClicked.addListener(async (id) => {
  const { notes = {} } = await chrome.storage.session.get('notes');
  const tabId = notes[id];
  if (tabId) {
    const tab = await chrome.tabs.update(tabId, { active: true }).catch(() => null);
    if (tab) await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
  }
  chrome.notifications.clear(id);
});
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== 'snooze') return false;
  // Done here, not in the popup: the popup closes as soon as its tab is closed.
  snoozeTab(msg.tab, msg.wakeAt).then((item) => sendResponse({ ok: true, item }), (err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});

// Exposed for the automated tests (called through the service worker).
Object.assign(self, { handleAlarm, handleMenuClick, wakeDue, syncAlarms, snoozeTab });
