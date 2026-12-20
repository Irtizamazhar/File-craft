/* Multi Search service worker: opens the result tabs (for the popup, the right-click menu, the "ms" address-bar
   keyword and the confirm page) and keeps the right-click menu in sync with your sites and groups. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/engines.js');

const MENU_PARENT = 'ms-parent';
const MENU_SELECTED = 'ms-selected';
const MENU_GROUP = 'ms-group:';

// ------------------------------------------------------------------ opening tabs
/**
 * Opens one tab per site. Asks first (confirm page) when more tabs than the user's limit would open, unless
 * `confirmed` is true (the popup asks inline). Returns { opened, urls } or { needsConfirm } or { error }.
 */
async function openSearch({ query, ids, mode, confirmed = false, fromTab = null, disposition = '' } = {}) {
  const q = String(query || '').trim();
  if (!q) return { opened: 0, error: 'empty-query' };
  const state = await MS.load();
  const engines = (ids || []).map((id) => state.engines.find((e) => e.id === id)).filter(Boolean).slice(0, MS.HARD_LIMIT);
  if (!engines.length) return { opened: 0, error: 'no-sites' };

  if (!confirmed && engines.length > state.settings.confirmOver) {
    const url = chrome.runtime.getURL(`pages/confirm.html?q=${encodeURIComponent(q)}&ids=${encodeURIComponent(engines.map((e) => e.id).join(','))}`);
    const props = { url, active: true };
    if (fromTab && fromTab.windowId !== undefined) { props.windowId = fromTab.windowId; props.index = fromTab.index + 1; }
    await chrome.tabs.create(props);
    return { opened: 0, needsConfirm: true, count: engines.length };
  }

  const urls = engines.map((e) => MS.buildUrl(e.url, q));
  const how = mode || state.settings.openMode;
  if (how === 'window') {
    await chrome.windows.create({ url: urls, focused: true });
    return { opened: urls.length, urls };
  }

  // New tabs go right after the tab the user is on, in the order of the site list.
  let anchor = fromTab;
  if (!anchor || anchor.windowId === undefined) [anchor] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  let start = 0;
  const created = [];
  if (disposition === 'currentTab' && anchor?.id !== undefined) {
    await chrome.tabs.update(anchor.id, { url: urls[0] });
    start = 1;
  }
  for (let i = start; i < urls.length; i++) {
    const props = { url: urls[i], active: false };
    if (anchor && anchor.windowId !== undefined && anchor.index !== undefined) {
      props.windowId = anchor.windowId;
      props.index = anchor.index + 1 + (i - start);
    }
    created.push(await chrome.tabs.create(props));
  }
  if ((how === 'foreground' || disposition === 'newForegroundTab') && created[0]) {
    await chrome.tabs.update(created[0].id, { active: true });
  }
  return { opened: urls.length, urls };
}

// ------------------------------------------------------------------ right-click menu
async function buildMenus() {
  const state = await MS.load();
  await chrome.contextMenus.removeAll();
  const add = (props) => new Promise((resolve) => chrome.contextMenus.create({ contexts: ['selection'], ...props }, () => { void chrome.runtime.lastError; resolve(); }));
  await add({ id: MENU_PARENT, title: 'Multi Search for “%s”' });
  await add({ id: MENU_SELECTED, parentId: MENU_PARENT, title: `Selected sites (${state.selected.length})` });
  if (state.groups.length) await add({ id: 'ms-separator', parentId: MENU_PARENT, type: 'separator' });
  for (const g of state.groups) await add({ id: MENU_GROUP + g.id, parentId: MENU_PARENT, title: `${g.name} (${g.engineIds.length})` });
}

let menuChain = Promise.resolve();
function rebuildMenus() {
  menuChain = menuChain.then(buildMenus).catch((err) => console.warn('Multi Search: menu update failed', err));
  return menuChain;
}

async function handleMenuClick(info, tab) {
  const query = String(info?.selectionText || '').trim();
  if (!query) return null;
  const state = await MS.load();
  let ids = null;
  if (info.menuItemId === MENU_SELECTED) ids = state.selected;
  else if (String(info.menuItemId).startsWith(MENU_GROUP)) ids = state.groups.find((g) => g.id === String(info.menuItemId).slice(MENU_GROUP.length))?.engineIds;
  if (!ids) return null;
  return openSearch({ query, ids, fromTab: tab || null });
}

// ------------------------------------------------------------------ address bar keyword "ms"
async function defaultSuggestion(groupName, count) {
  const what = groupName ? `${MS.escapeXml(groupName)} (${count} site${count === 1 ? '' : 's'})` : `${count} selected site${count === 1 ? '' : 's'}`;
  chrome.omnibox.setDefaultSuggestion({ description: `Search ${what} for <match>%s</match>` });
}

async function handleOmniboxChanged(text, suggest) {
  const state = await MS.load();
  const { group, query } = MS.parseGroupPrefix(text, state.groups);
  await defaultSuggestion(group?.name, group ? group.engineIds.length : state.selected.length);
  const q = query || text.trim();
  suggest(state.groups.filter((g) => g !== group && g.engineIds.length).slice(0, 6).map((g) => ({
    content: `${g.name}: ${q}`,
    description: `Search <match>${MS.escapeXml(g.name)}</match> (${g.engineIds.length} sites) for <dim>${MS.escapeXml(q)}</dim>`,
  })));
}

/** "ms solar panels" searches the selected sites; "ms code: fetch api" searches the group named "code". */
async function handleOmnibox(text, disposition) {
  const state = await MS.load();
  const { group, query } = MS.parseGroupPrefix(text, state.groups);
  return openSearch({ query, ids: group ? group.engineIds : state.selected, disposition });
}

// ------------------------------------------------------------------ listeners (registered synchronously)
chrome.runtime.onInstalled.addListener(() => { rebuildMenus(); });
chrome.runtime.onStartup.addListener(() => { rebuildMenus(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes[MS.KEYS.groups] || changes[MS.KEYS.selected] || changes[MS.KEYS.engines])) rebuildMenus();
});
chrome.contextMenus.onClicked.addListener((info, tab) => { handleMenuClick(info, tab).catch((err) => console.warn('Multi Search:', err)); });
chrome.omnibox.onInputStarted.addListener(async () => {
  const state = await MS.load();
  defaultSuggestion('', state.selected.length);
});
chrome.omnibox.onInputChanged.addListener((text, suggest) => { handleOmniboxChanged(text, suggest).catch(() => {}); });
chrome.omnibox.onInputEntered.addListener((text, disposition) => { handleOmnibox(text, disposition).catch((err) => console.warn('Multi Search:', err)); });

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== 'ms-open') return false;
  openSearch({ query: msg.query, ids: msg.ids, mode: msg.mode, confirmed: !!msg.confirmed })
    .then(async (result) => {
      if (msg.closeSender && sender.tab?.id !== undefined && result.opened) await chrome.tabs.remove(sender.tab.id).catch(() => {});
      sendResponse(result);
    })
    .catch((err) => sendResponse({ opened: 0, error: String(err?.message || err) }));
  return true;
});

Object.assign(self, { openSearch, handleMenuClick, handleOmnibox, rebuildMenus });
