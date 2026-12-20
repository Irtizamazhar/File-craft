/* Website Time Tracker service worker.
   Tracks the active tab's website while a Chrome window is focused and the user is not idle (60 s; a tab playing
   audio keeps counting; a locked screen always stops). MV3 workers are short-lived, so the running session
   {host, tabId, start} lives in chrome.storage.session and is added to chrome.storage.local `days`
   ({YYYY-MM-DD: {host: ms}}) on every switch and on a 1-minute alarm. Data never leaves the device. */
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/time-utils.js');
const TU = self.TimeUtils;

const TICK = 'tick';
const LIMIT_ALARM = 'limit-check';
const IDLE_SECONDS = 60;
const MAX_GAP_MS = 2.5 * 60 * 1000; // never add more than this per flush (protects against sleep / missed alarms)
const DEFAULT_SETTINGS = { retentionDays: 90, paused: false };

// ---------------------------------------------------------------- storage helpers
const getLocal = async (key, fallback) => { const d = await chrome.storage.local.get(key); return d[key] ?? fallback; };
const getCurrent = async () => (await chrome.storage.session.get('current')).current || null;
const setCurrent = (current) => chrome.storage.session.set({ current });
const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await getLocal('settings', {})) });

// Serialize storage updates: events can arrive together and must not overwrite each other's writes.
let chain = Promise.resolve();
const serial = (fn) => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };

// ---------------------------------------------------------------- tracking core (exported for tests)
/** Save the running session up to `now`. stop=true ends it; otherwise it continues from `now`. */
async function flushNow(now = Date.now(), { stop = false } = {}) {
  const cur = await getCurrent();
  if (!cur) return;
  const from = Math.max(cur.start, now - MAX_GAP_MS);
  if (now > from) {
    const days = await getLocal('days', {});
    TU.addTime(days, cur.host, from, now);
    await chrome.storage.local.set({ days });
  }
  await setCurrent(stop ? null : { ...cur, start: now });
}

/** Start (or keep) tracking this tab. Ends the previous session first when the website changes. */
async function trackNow(tab, now = Date.now()) {
  const host = tab && TU.hostOf(tab.url);
  const cur = await getCurrent();
  if (cur && host && cur.host === host) {
    if (cur.tabId !== tab.id) await setCurrent({ ...cur, tabId: tab.id });
  } else {
    await flushNow(now, { stop: true });
    if (host) await setCurrent({ host, tabId: tab.id, start: now });
  }
  if (host && (await enforceNow(host, now))) return;
  await scheduleLimitAlarm(now);
}

const stopNow = (now = Date.now()) => flushNow(now, { stop: true });

/** Decide what should be tracked from the real browser state. */
async function refreshNow(now = Date.now()) {
  const settings = await getSettings();
  if (settings.paused) return stopNow(now);
  const idle = (await chrome.storage.session.get('idleState')).idleState || 'active';
  const win = await chrome.windows.getLastFocused().catch(() => null);
  if (!win || !win.focused || idle === 'locked') return stopNow(now);
  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
  if (!tab || (idle === 'idle' && !tab.audible)) return stopNow(now);
  return trackNow(tab, now);
}

// ---------------------------------------------------------------- daily limits
const limitPage = (site, from) => `${chrome.runtime.getURL('pages/limit.html')}?site=${encodeURIComponent(site)}&from=${encodeURIComponent(from || '')}`;

/** The limit (site + minutes) that applies to a host, if any. */
async function limitFor(host) {
  const limits = await getLocal('limits', {});
  const site = Object.keys(limits).filter((s) => TU.matchesSite(host, s)).sort((a, b) => b.length - a.length)[0];
  return site ? { site, minutes: Number(limits[site]) } : null;
}

/** If the host is over its daily limit: stop tracking it, send its tabs to the limit page, notify once a day. */
async function enforceNow(host, now = Date.now()) {
  const limit = await limitFor(host);
  if (!limit || !(limit.minutes > 0)) return false;
  const key = TU.dayKey(now);
  const days = await getLocal('days', {});
  const cur = await getCurrent();
  const used = TU.usedOn(days, limit.site, key, cur, now);
  if (used < limit.minutes * 60000) return false;
  if (cur && TU.matchesSite(cur.host, limit.site)) await flushNow(now, { stop: true });
  const tabs = await chrome.tabs.query({});
  for (const t of tabs) {
    if (TU.matchesSite(TU.hostOf(t.url), limit.site)) await chrome.tabs.update(t.id, { url: limitPage(limit.site, t.url) }).catch(() => {});
  }
  const notified = await getLocal('notified', {});
  const list = notified[key] || [];
  if (!list.includes(limit.site)) {
    await chrome.storage.local.set({ notified: { [key]: [...list, limit.site] } }); // keep only today's list
    chrome.notifications.create(`limit:${limit.site}`, {
      type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), priority: 1,
      title: 'Daily limit reached', message: `You spent ${TU.fmt(used)} on ${limit.site} today (limit ${limit.minutes} min). It resets at midnight.`,
    });
  }
  return true;
}

/** One-shot alarm at the moment the current website would reach its limit (alarms: at least 30 s ahead). */
async function scheduleLimitAlarm(now = Date.now()) {
  await chrome.alarms.clear(LIMIT_ALARM);
  const cur = await getCurrent();
  if (!cur) return;
  const limit = await limitFor(cur.host);
  if (!limit) return;
  const used = TU.usedOn(await getLocal('days', {}), limit.site, TU.dayKey(now), cur, now);
  const left = limit.minutes * 60000 - used;
  chrome.alarms.create(LIMIT_ALARM, { when: now + Math.max(30000, left + 500) });
}

/** A tab opened or navigated to a site that already used up its limit goes straight to the limit page. */
async function checkNavigation(tab, now = Date.now()) {
  const host = TU.hostOf(tab.url);
  if (host) await enforceNow(host, now);
}

// ---------------------------------------------------------------- housekeeping
async function pruneNow(now = Date.now()) {
  const { retentionDays } = await getSettings();
  const days = await getLocal('days', {});
  if (TU.prune(days, retentionDays, now)) await chrome.storage.local.set({ days });
}

async function tickNow(now = Date.now()) {
  await flushNow(now);
  const cur = await getCurrent();
  if (cur) await enforceNow(cur.host, now);
  const today = TU.dayKey(now);
  if ((await getLocal('lastPrune', '')) !== today) {
    await pruneNow(now);
    await chrome.storage.local.set({ lastPrune: today });
  }
  await refreshNow(now);
}

async function setup() {
  chrome.idle.setDetectionInterval(IDLE_SECONDS);
  const existing = await chrome.alarms.get(TICK);
  if (!existing) chrome.alarms.create(TICK, { periodInMinutes: 1 });
  const state = await chrome.idle.queryState(IDLE_SECONDS).catch(() => 'active');
  await chrome.storage.session.set({ idleState: state });
  await refreshNow();
}

// ---------------------------------------------------------------- events (registered synchronously at top level)
chrome.runtime.onInstalled.addListener(() => serial(setup));
chrome.runtime.onStartup.addListener(() => serial(setup));
chrome.tabs.onActivated.addListener(() => serial(() => refreshNow()));
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.url) serial(() => checkNavigation(tab));
  if (tab.active && (info.url || info.status === 'complete' || 'audible' in info)) serial(() => refreshNow());
});
chrome.tabs.onRemoved.addListener(() => serial(() => refreshNow()));
chrome.windows.onFocusChanged.addListener(() => serial(() => refreshNow()));
chrome.idle.onStateChanged.addListener((idleState) => serial(async () => {
  await chrome.storage.session.set({ idleState });
  await refreshNow();
}));
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TICK) serial(() => tickNow());
  if (alarm.name === LIMIT_ALARM) serial(async () => { await flushNow(); const cur = await getCurrent(); if (cur) await enforceNow(cur.host); });
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.limits || changes.settings)) serial(() => scheduleLimitAlarm().then(() => refreshNow()));
});
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'flush') {
    serial(() => flushNow()).then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
    return true;
  }
  return false;
});

// Exported for tests (fake clocks): each call goes through the same queue as real events.
self.tracker = {
  track: (tab, now) => serial(() => trackNow(tab, now)),
  flush: (now) => serial(() => flushNow(now)),
  stop: (now) => serial(() => stopNow(now)),
  tick: (now) => serial(() => tickNow(now)),
  enforce: (host, now) => serial(() => enforceNow(host, now)),
  prune: (now) => serial(() => pruneNow(now)),
  refresh: (now) => serial(() => refreshNow(now)),
  current: getCurrent,
  MAX_GAP_MS,
};
