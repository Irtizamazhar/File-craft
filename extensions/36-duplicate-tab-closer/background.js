/* Editgoo Duplicate Tab Closer – service worker.
   1. Keeps the toolbar badge in sync with the number of duplicate tabs.
   2. Optional prevention: when a NEWLY OPENED tab shows a page that is already open, it closes the new tab
      (and switches to the existing one if the new tab was in front). Tabs you navigated from another page are
      never closed, so their back history is never lost. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/dupes.js');

async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...Dupes.DEFAULTS, ...(settings || {}) };
}

// ---------------------------------------------------------------- badge
async function updateBadge() {
  const settings = await getSettings();
  let count = 0;
  if (settings.badge) {
    const [tabs, win] = await Promise.all([chrome.tabs.query({}), chrome.windows.getLastFocused().catch(() => null)]);
    count = Dupes.extraCount(Dupes.findGroups(tabs, { ...settings, focusedWindowId: win?.id }));
  }
  await chrome.action.setBadgeBackgroundColor({ color: '#f04457' });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  await chrome.action.setBadgeText({ text: count ? String(count) : '' });
  await chrome.action.setTitle({ title: count ? `Editgoo Duplicate Tabs – ${count} duplicate tab${count === 1 ? '' : 's'}` : 'Editgoo Duplicate Tabs' });
  return count;
}

let badgeTimer;
function scheduleBadge() {
  clearTimeout(badgeTimer);
  badgeTimer = setTimeout(() => updateBadge().catch((err) => console.warn('Editgoo: badge update failed', err)), 250);
}

// ---------------------------------------------------------------- prevention
// Ids of tabs opened while the extension runs that have not shown a web page yet. Only these can be closed.
const fresh = new Set();
const freshReady = chrome.storage.session.get('fresh')
  .then(({ fresh: saved = [] }) => saved.forEach((id) => fresh.add(id)))
  .catch(() => {});
const saveFresh = () => chrome.storage.session.set({ fresh: [...fresh] }).catch(() => {});
// Right after Chrome starts, restored tabs are created again: never treat them as new.
let quietUntil = 0;

/** Called when a tab commits a URL or finishes loading. Returns true when the tab was closed as a duplicate. */
async function maybePrevent(tab) {
  await freshReady;
  if (!tab || !fresh.has(tab.id)) return false;
  if (!/^(https?|file):/i.test(tab.url || '')) return false; // still blank or on the new tab page: wait
  fresh.delete(tab.id); // a second event for the same tab stops at the check above
  saveFresh();

  const settings = await getSettings();
  if (!settings.prevent || tab.pinned || tab.incognito) return false;
  const key = Dupes.keyFor(tab, settings);
  if (!key) return false;
  const tabs = await chrome.tabs.query({});
  const others = tabs.filter((t) => t.id !== tab.id && Dupes.keyFor(t, settings) === key);
  if (!others.length) return false;
  if (tabs.filter((t) => t.windowId === tab.windowId).length < 2) return false; // closing it would close the window

  // Existing copy to show: same window first, then pinned, then the first one opened.
  others.sort((a, b) => (a.windowId === tab.windowId ? 0 : 1) - (b.windowId === tab.windowId ? 0 : 1)
    || (a.pinned ? 0 : 1) - (b.pinned ? 0 : 1) || a.id - b.id);
  const existing = others[0];
  if (tab.active) {
    await chrome.tabs.update(existing.id, { active: true });
    if (existing.windowId !== tab.windowId) await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {});
  }
  await chrome.tabs.remove(tab.id);

  const note = { title: existing.title || Dupes.label(Dupes.normalize(existing.url, settings)), url: existing.url, at: Date.now() };
  await chrome.storage.session.set({ lastPrevented: note }).catch(() => {});
  if (settings.notify && chrome.notifications) {
    chrome.notifications.create(`editgoo-dup-${note.at}`, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Duplicate tab closed',
      message: `"${note.title}" was already open, so the new copy was closed.`,
      priority: 0,
    }, () => void chrome.runtime.lastError);
  }
  return true;
}

// ---------------------------------------------------------------- events (registered synchronously at top level)
chrome.runtime.onInstalled.addListener(() => scheduleBadge());
chrome.runtime.onStartup.addListener(() => { quietUntil = Date.now() + 20000; scheduleBadge(); });

chrome.tabs.onCreated.addListener((tab) => {
  if (Date.now() >= quietUntil && !tab.incognito) {
    fresh.add(tab.id);
    saveFresh();
  }
  scheduleBadge();
});

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.url || info.status === 'complete') {
    maybePrevent(tab).catch((err) => console.warn('Editgoo: duplicate check failed', err));
  }
  if (info.url || info.status === 'complete' || 'pinned' in info) scheduleBadge();
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (fresh.delete(tabId)) saveFresh();
  scheduleBadge();
});
chrome.tabs.onReplaced.addListener(() => scheduleBadge());
chrome.tabs.onAttached.addListener(() => scheduleBadge());
chrome.tabs.onDetached.addListener(() => scheduleBadge());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) scheduleBadge();
});

// Exposed for the automated tests (called through the service worker).
self.updateBadge = updateBadge;
self.maybePrevent = maybePrevent;
