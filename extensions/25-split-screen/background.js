/* Editgoo Split Screen – service worker. Chrome has no way to show two tabs inside one tab, so the split view is
   two browser windows tiled side by side on the work area of the current screen:
     left  = the window of the tab you were on (resized),
     right = the tab you picked, in its own window (or a new window for an address).
   Before splitting, the original window size/state and the picked tab's position are saved, so Restore can put
   the tab back where it was and give the window its old size. The state lives in chrome.storage.session. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below

const MIN_RATIO = 0.3;
const MAX_RATIO = 0.7;
const clampRatio = (r) => Math.min(MAX_RATIO, Math.max(MIN_RATIO, Number(r) || 0.5));

async function getSplit() {
  const { split = null } = await chrome.storage.session.get('split');
  return split;
}
const setSplit = (split) => (split ? chrome.storage.session.set({ split }) : chrome.storage.session.remove('split'));

/**
 * Usable area of the screen: the one measured by the popup (window.screen in the popup = the display of the current
 * window, without the taskbar), otherwise the current window's own bounds. (chrome.system.display is not used: it
 * needs an extra permission and gives the same information.)
 */
function workAreaFor(win, area) {
  const ok = area && ['left', 'top', 'width', 'height'].every((k) => Number.isFinite(area[k])) && area.width >= 200 && area.height >= 200;
  if (ok) return { left: Math.round(area.left), top: Math.round(area.top), width: Math.round(area.width), height: Math.round(area.height) };
  return { left: win.left ?? 0, top: win.top ?? 0, width: win.width ?? 1280, height: win.height ?? 800 };
}

/** Left and right window bounds for a ratio (share of the width for the left window). */
function layoutBounds(area, ratio) {
  const leftWidth = Math.round(area.width * clampRatio(ratio));
  return {
    left: { left: area.left, top: area.top, width: leftWidth, height: area.height },
    right: { left: area.left + leftWidth, top: area.top, width: area.width - leftWidth, height: area.height },
  };
}

async function place(windowId, bounds) {
  const win = await chrome.windows.get(windowId);
  if (win.state !== 'normal') await chrome.windows.update(windowId, { state: 'normal' });
  await chrome.windows.update(windowId, bounds);
}

async function applyLayout(split) {
  const b = layoutBounds(split.area, split.ratio);
  await place(split.leftWindowId, b.left);
  await place(split.rightWindowId, b.right);
}

/**
 * Starts a split view. opts: { leftTabId, rightTabId } or { leftTabId, url } (url '' = new tab), ratio, area.
 * Returns the saved split state.
 */
async function startSplit({ leftTabId, rightTabId = null, url = null, ratio = 0.5, area: screenArea = null }) {
  if (await getSplit()) await restoreSplit();
  const leftTab = await chrome.tabs.get(leftTabId);
  const leftWin = await chrome.windows.get(leftTab.windowId);
  const area = workAreaFor(leftWin, screenArea);
  const split = {
    ratio: clampRatio(ratio),
    area,
    leftWindowId: leftWin.id,
    leftTabId,
    original: { windowId: leftWin.id, state: leftWin.state, left: leftWin.left, top: leftWin.top, width: leftWin.width, height: leftWin.height },
    right: null,
    swapped: false,
  };

  if (rightTabId !== null && rightTabId !== undefined) {
    if (rightTabId === leftTabId) throw new Error('Pick a different tab for the right side.');
    const rightTab = await chrome.tabs.get(rightTabId);
    const siblings = await chrome.tabs.query({ windowId: rightTab.windowId });
    split.right = { tabId: rightTab.id, fromWindowId: rightTab.windowId, index: rightTab.index, pinned: rightTab.pinned, groupId: rightTab.groupId, created: false };
    if (rightTab.windowId !== leftWin.id && siblings.length === 1) {
      split.rightWindowId = rightTab.windowId; // already alone in its window: reuse it
      split.right.ownWindow = true;
      const rw = await chrome.windows.get(rightTab.windowId);
      split.right.windowBounds = { state: rw.state, left: rw.left, top: rw.top, width: rw.width, height: rw.height };
    } else {
      const win = await chrome.windows.create({ tabId: rightTab.id, focused: false });
      split.rightWindowId = win.id;
    }
  } else {
    const createUrl = url && /^(https?|file):/i.test(url) ? url : undefined;
    const win = await chrome.windows.create({ url: createUrl, focused: false });
    split.rightWindowId = win.id;
    split.right = { tabId: win.tabs[0].id, created: true };
  }

  await setSplit(split);
  await applyLayout(split);
  await chrome.windows.update(split.rightWindowId, { focused: true }).catch(() => {});
  await chrome.windows.update(split.leftWindowId, { focused: true }).catch(() => {});
  return split;
}

async function setRatio(ratio) {
  const split = await getSplit();
  if (!split) throw new Error('Split view is not on.');
  split.ratio = clampRatio(ratio);
  await setSplit(split);
  await applyLayout(split);
  return split;
}

/** Exchanges the two sides (the window on the left goes right and the other way round), keeping their widths. */
async function swapSides() {
  const split = await getSplit();
  if (!split) throw new Error('Split view is not on.');
  [split.leftWindowId, split.rightWindowId] = [split.rightWindowId, split.leftWindowId];
  split.ratio = clampRatio(1 - split.ratio);
  split.swapped = !split.swapped;
  await setSplit(split);
  await applyLayout(split);
  return split;
}

const exists = (windowId) => chrome.windows.get(windowId).then(() => true, () => false);

/** Ends the split: the right tab goes back to its window and position, the original window gets its old size. */
async function restoreSplit() {
  const split = await getSplit();
  if (!split) return null;
  await setSplit(null);
  const originalId = split.original.windowId;
  const originalAlive = await exists(originalId);
  const right = split.right || {};
  const rightTab = right.tabId !== undefined ? await chrome.tabs.get(right.tabId).catch(() => null) : null;

  if (rightTab && !right.ownWindow) {
    let target = right.created ? originalId : right.fromWindowId;
    let index = right.created ? -1 : right.index;
    if (!(await exists(target)) || target === undefined) { target = originalId; index = -1; }
    if (await exists(target)) {
      await chrome.tabs.move(rightTab.id, { windowId: target, index });
      if (right.pinned) await chrome.tabs.update(rightTab.id, { pinned: true }).catch(() => {});
      if (right.groupId !== undefined && right.groupId !== -1) await chrome.tabs.group({ tabIds: [rightTab.id], groupId: right.groupId }).catch(() => {});
    }
  } else if (rightTab && right.ownWindow && right.windowBounds) {
    await restoreBounds(rightTab.windowId, right.windowBounds);
  }

  if (originalAlive) {
    await restoreBounds(originalId, split.original);
    const leftTab = await chrome.tabs.get(split.leftTabId).catch(() => null);
    if (leftTab && leftTab.windowId === originalId) await chrome.tabs.update(leftTab.id, { active: true }).catch(() => {});
    await chrome.windows.update(originalId, { focused: true }).catch(() => {});
  }
  return { originalWindowId: originalId };
}

async function restoreBounds(windowId, saved) {
  if (saved.state === 'maximized' || saved.state === 'fullscreen' || saved.state === 'minimized') {
    await chrome.windows.update(windowId, { state: 'normal' }).catch(() => {});
    await chrome.windows.update(windowId, { state: saved.state }).catch(() => {});
  } else {
    await place(windowId, { left: saved.left, top: saved.top, width: saved.width, height: saved.height }).catch(() => {});
  }
}

// One of the split windows was closed: the split is over.
chrome.windows.onRemoved.addListener(async (windowId) => {
  const split = await getSplit();
  if (split && (windowId === split.leftWindowId || windowId === split.rightWindowId)) await setSplit(null);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const jobs = {
    split: () => startSplit(msg),
    ratio: () => setRatio(msg.ratio),
    swap: () => swapSides(),
    restore: () => restoreSplit(),
    state: () => getSplit(),
  };
  const job = jobs[msg?.type];
  if (!job) return false;
  job().then((result) => sendResponse({ ok: true, result }), (err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});

// Exposed for the automated tests.
Object.assign(self, { startSplit, setRatio, swapSides, restoreSplit, getSplit, layoutBounds, workAreaFor });
