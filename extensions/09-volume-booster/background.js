'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
/* Editgoo Volume Booster – service worker.
   The popup gets a tab-capture stream id (that needs the user's click on the toolbar icon) and asks this worker to
   start a boost. The worker keeps an offscreen document that plays the captured tab audio through a gain chain.
   State (which tab is boosted and by how much) lives in chrome.storage.session, so it survives a worker restart
   but not a browser restart (the captures end then anyway). */

importScripts('js/boost-chain.js');

const OFFSCREEN_URL = 'offscreen.html';
const SETTINGS_DEFAULTS = { limiter: true };

async function getBoosts() {
  return (await chrome.storage.session.get('boosts')).boosts || {};
}
async function setBoosts(boosts) {
  await chrome.storage.session.set({ boosts });
}
async function getSettings() {
  return { ...SETTINGS_DEFAULTS, ...((await chrome.storage.local.get('settings')).settings || {}) };
}

async function hasOffscreen() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)] });
  return contexts.length > 0;
}

let creating = null;
async function ensureOffscreen() {
  if (await hasOffscreen()) return;
  if (!creating) {
    creating = chrome.offscreen.createDocument({ url: OFFSCREEN_URL, reasons: ['USER_MEDIA'], justification: 'Plays the boosted audio of the tab you chose.' })
      .finally(() => { creating = null; });
  }
  await creating;
}

async function toOffscreen(type, data = {}) {
  const res = await chrome.runtime.sendMessage({ target: 'offscreen', type, ...data });
  if (!res) throw new Error('The audio engine did not answer.');
  if (!res.ok) throw new Error(res.error);
  return res.result;
}

const badgeText = (gain) => `${Math.round(gain * 100)}`;

async function showBadge(tabId, gain) {
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: gain > 1 ? '#E8553D' : '#5A6270' });
    await chrome.action.setBadgeText({ tabId, text: badgeText(gain) });
  } catch { /* tab closed */ }
}
async function clearBadge(tabId) {
  try { await chrome.action.setBadgeText({ tabId, text: '' }); } catch { /* tab closed */ }
}

async function closeOffscreenIfIdle() {
  const boosts = await getBoosts();
  if (Object.keys(boosts).length) return;
  if (await hasOffscreen()) await chrome.offscreen.closeDocument().catch(() => {});
}

async function startBoost(tabId, streamId, gain) {
  const value = BoostChain.clampGain(gain);
  const settings = await getSettings();
  const tab = await chrome.tabs.get(tabId);
  await ensureOffscreen();
  const report = await toOffscreen('start', { tabId, streamId, gain: value, limiter: settings.limiter, muted: !!tab.mutedInfo?.muted });
  const boosts = await getBoosts();
  boosts[tabId] = { gain: value };
  await setBoosts(boosts);
  await showBadge(tabId, value);
  return report;
}

async function setGain(tabId, gain) {
  const value = BoostChain.clampGain(gain);
  const boosts = await getBoosts();
  if (!boosts[tabId]) throw new Error('This tab is not boosted.');
  boosts[tabId] = { gain: value };
  await setBoosts(boosts);
  await showBadge(tabId, value);
  return toOffscreen('gain', { tabId, gain: value });
}

/** Ends the boost for a tab and releases the capture (Chrome's sharing indicator goes away). */
async function stopBoost(tabId) {
  const boosts = await getBoosts();
  delete boosts[tabId];
  await setBoosts(boosts);
  await clearBadge(tabId);
  let report = null;
  if (await hasOffscreen()) report = await toOffscreen('stop', { tabId }).catch(() => null);
  await closeOffscreenIfIdle();
  return report;
}

async function setLimiter(on) {
  const settings = await getSettings();
  settings.limiter = !!on;
  await chrome.storage.local.set({ settings });
  if (await hasOffscreen()) await toOffscreen('limiter', { limiter: settings.limiter }).catch(() => {});
  return settings;
}

/** Drops boosts whose capture no longer exists (for example after the offscreen document was closed by Chrome). */
async function getState() {
  const boosts = await getBoosts();
  const report = (await hasOffscreen()) ? await toOffscreen('report').catch(() => null) : null;
  const live = new Set((report?.graphs || []).filter((g) => g.live).map((g) => String(g.tabId)));
  let changed = false;
  for (const id of Object.keys(boosts)) {
    if (!live.has(id)) { delete boosts[id]; changed = true; clearBadge(Number(id)); }
  }
  if (changed) { await setBoosts(boosts); await closeOffscreenIfIdle(); }
  return { boosts, settings: await getSettings(), report };
}

async function levels(tabId) {
  if (!(await hasOffscreen())) return null;
  return toOffscreen('levels', { tabId }).catch(() => null);
}

const handlers = {
  start: (m) => startBoost(m.tabId, m.streamId, m.gain),
  gain: (m) => setGain(m.tabId, m.gain),
  stop: (m) => stopBoost(m.tabId),
  limiter: (m) => setLimiter(m.on),
  state: () => getState(),
  levels: (m) => levels(m.tabId),
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target === 'offscreen') return false;
  if (msg.target === 'background' && msg.type === 'ended') {
    stopBoost(msg.tabId).catch(() => {});
    return false;
  }
  const handler = msg.target === undefined && handlers[msg.type];
  if (!handler) return false;
  Promise.resolve(handler(msg)).then(
    (result) => sendResponse({ ok: true, result }),
    (err) => sendResponse({ ok: false, error: String(err?.message || err) }),
  );
  return true;
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const boosts = await getBoosts();
  if (boosts[tabId]) await stopBoost(tabId);
});

chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (!info.mutedInfo && info.status !== 'complete') return;
  const boosts = await getBoosts();
  const boost = boosts[tabId];
  if (!boost) return;
  // Chrome's tab mute does not silence a captured stream, so the boosted output is muted here as well.
  if (info.mutedInfo && (await hasOffscreen())) await toOffscreen('mute', { tabId, muted: info.mutedInfo.muted }).catch(() => {});
  if (info.status === 'complete') await showBadge(tabId, boost.gain);
});

// For tests.
Object.assign(self, { startBoost, setGain, stopBoost, setLimiter, getState, levels, hasOffscreen });
