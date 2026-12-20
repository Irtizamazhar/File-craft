/* Website Change Monitor service worker: scheduled checks with chrome.alarms, offscreen parsing, change history,
   badge and notifications. A check downloads the watched page only if the user granted access to its site,
   without cookies unless "use my login" is on for that watch. */
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/monitor.js');
const M = self.Monitor;
const FETCH_TIMEOUT = 20000;
const MAX_HTML = 5000000;

const getWatches = async () => (await chrome.storage.local.get('watches')).watches || [];
const STORE_BUDGET = 8 * 1024 * 1024; // chrome.storage.local holds 10 MB; keep a margin
/** Drop the oldest saved changes (across all watches) while the list is over the storage budget. */
function fitStorage(watches) {
  const size = () => new TextEncoder().encode(JSON.stringify(watches)).length;
  while (size() > STORE_BUDGET) {
    let oldest = null;
    for (const w of watches) if (w.history && w.history.length && (!oldest || w.history[0].t < oldest.history[0].t)) oldest = w;
    if (!oldest) break;
    oldest.history.shift();
  }
  return watches;
}
const setWatches = (watches) => chrome.storage.local.set({ watches: fitStorage(watches) });
let chain = Promise.resolve();
const serial = (fn) => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };
const originPattern = (url) => { const u = new URL(url); return `${u.protocol}//${u.hostname}/*`; };
const alarmName = (id) => `watch:${id}`;

async function ensureOffscreen() {
  if (chrome.offscreen.hasDocument && (await chrome.offscreen.hasDocument())) return;
  try {
    await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['DOM_PARSER'], justification: 'Read the text of watched pages to detect changes.' });
  } catch (err) {
    if (!/single offscreen|already exists/i.test(String(err && err.message))) throw err;
  }
}

async function updateBadge() {
  const unseen = (await getWatches()).reduce((n, w) => n + (w.unseen || 0), 0);
  await chrome.action.setBadgeBackgroundColor({ color: '#f04457' });
  await chrome.action.setBadgeText({ text: unseen ? String(Math.min(unseen, 99)) : '' });
}

/** Add (or update) a watch and take the first snapshot when access is already granted. */
async function addNow(input, now = Date.now()) {
  const watches = await getWatches();
  const interval = [15, 60, 360, 1440].includes(Number(input.intervalMin)) ? Number(input.intervalMin) : 60;
  const selector = String(input.selector || '').slice(0, 500);
  let watch = watches.find((w) => w.url === input.url && w.selector === selector);
  const fields = { url: input.url, title: String(input.title || input.url).slice(0, 200), selector, sectionLabel: String(input.sectionLabel || '').slice(0, 120), intervalMin: interval, useLogin: !!input.useLogin };
  if (watch) Object.assign(watch, fields);
  else {
    watch = { id: `w${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, ...fields, created: now, snapshot: null, history: [], unseen: 0, status: 'new', statusText: 'Waiting for the first check.', lastCheck: null };
    watches.push(watch);
  }
  await setWatches(watches);
  await chrome.alarms.create(alarmName(watch.id), { periodInMinutes: interval, delayInMinutes: interval });
  if (await chrome.permissions.contains({ origins: [originPattern(watch.url)] })) return checkNow(watch.id, now);
  return watch;
}

/** Download, extract the watched text, compare with the last snapshot. Returns the updated watch. */
async function checkNow(id, now = Date.now()) {
  const watch = (await getWatches()).find((w) => w.id === id);
  if (!watch) return null;
  let update = {};
  let changed = false;
  if (!(await chrome.permissions.contains({ origins: [originPattern(watch.url)] }))) {
    update = { status: 'no-access', statusText: 'Checks need access to this site.' };
  } else {
    try {
      const res = await fetch(watch.url, { credentials: watch.useLogin ? 'include' : 'omit', cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(FETCH_TIMEOUT) });
      if (!res.ok) throw Object.assign(new Error(`The site answered HTTP ${res.status}.`), { http: true });
      const html = (await res.text()).slice(0, MAX_HTML);
      await ensureOffscreen();
      const parsed = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'text', html, selector: watch.selector });
      if (!parsed || !parsed.ok) {
        update = { status: 'empty', statusText: watch.selector
          ? 'The watched section was not found in the downloaded page (the site may build it with JavaScript or changed its layout).'
          : 'The downloaded page has no readable text.' };
      } else {
        const digest = M.hash(parsed.text);
        if (!watch.snapshot) {
          update = { snapshot: { hash: digest, text: parsed.text.slice(0, M.MAX_TEXT), t: now }, status: 'ok', statusText: 'First snapshot saved.' };
        } else if (digest !== watch.snapshot.hash) {
          changed = true;
          update = {
            history: M.addChange(watch.history, { t: now, old: watch.snapshot.text, new: parsed.text }),
            snapshot: { hash: digest, text: parsed.text.slice(0, M.MAX_TEXT), t: now },
            unseen: (watch.unseen || 0) + 1, status: 'changed', statusText: 'Changed', lastChange: now,
          };
        } else {
          update = { status: watch.unseen ? 'changed' : 'ok', statusText: watch.unseen ? 'Changed' : 'No change' };
        }
      }
    } catch (err) {
      const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
      update = { status: 'error', statusText: err && err.http ? err.message : timedOut ? 'The site did not answer within 20 seconds.' : 'Network error: the site could not be reached.' };
    }
  }
  update.lastCheck = now;
  const watches = await getWatches(); // re-read: the list may have changed while fetching
  const target = watches.find((w) => w.id === id);
  if (!target) return null;
  Object.assign(target, update);
  await setWatches(watches);
  if (changed) {
    await updateBadge();
    await chrome.notifications.create(`change:${id}:${now}`, {
      type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), priority: 1,
      title: 'Page changed', message: `${target.title}${target.sectionLabel ? ` (${target.sectionLabel})` : ''} has changed. Click to see the differences.`,
    });
  }
  return target;
}

async function removeNow(id) {
  await setWatches((await getWatches()).filter((w) => w.id !== id));
  await chrome.alarms.clear(alarmName(id));
  await updateBadge();
}

async function markSeen(id) {
  const watches = await getWatches();
  const w = watches.find((x) => x.id === id);
  if (w && w.unseen) { w.unseen = 0; if (w.status === 'changed') { w.status = 'ok'; w.statusText = 'Changes seen'; } await setWatches(watches); }
  await updateBadge();
}

async function ensureAlarms() {
  for (const w of await getWatches()) {
    if (!(await chrome.alarms.get(alarmName(w.id)))) chrome.alarms.create(alarmName(w.id), { periodInMinutes: w.intervalMin, delayInMinutes: 1 });
  }
  await updateBadge();
}

// ---------------------------------------------------------------- events
chrome.runtime.onInstalled.addListener(() => serial(ensureAlarms));
chrome.runtime.onStartup.addListener(() => serial(ensureAlarms));
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name.startsWith('watch:')) serial(() => checkNow(alarm.name.slice(6))); });
chrome.permissions.onAdded.addListener(() => serial(async () => {
  for (const w of await getWatches()) {
    if ((w.status === 'no-access' || w.status === 'new') && (await chrome.permissions.contains({ origins: [originPattern(w.url)] }))) await checkNow(w.id);
  }
}));
chrome.notifications.onClicked.addListener((nid) => {
  const id = nid.split(':')[1];
  chrome.tabs.create({ url: chrome.runtime.getURL(`pages/diff.html?id=${encodeURIComponent(id)}`) });
  chrome.notifications.clear(nid);
});
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target === 'offscreen') return false;
  const reply = (p) => { p.then(sendResponse, (e) => sendResponse({ error: String(e) })); return true; };
  if (msg.type === 'add') return reply(serial(() => addNow(msg.watch)));
  if (msg.type === 'check') return reply(serial(() => checkNow(msg.id)));
  if (msg.type === 'remove') return reply(serial(() => removeNow(msg.id)));
  if (msg.type === 'seen') return reply(serial(() => markSeen(msg.id)));
  if (msg.type === 'picked' && sender.tab) {
    return reply(chrome.storage.session.get('picks').then(({ picks = {} }) => {
      picks[sender.tab.id] = { url: msg.url, selector: msg.selector, preview: msg.preview, label: msg.label, at: Date.now() };
      return chrome.storage.session.set({ picks });
    }));
  }
  return false;
});

// Exported for tests.
self.monitor = {
  add: (watch, now) => serial(() => addNow(watch, now)),
  check: (id, now) => serial(() => checkNow(id, now)),
  remove: (id) => serial(() => removeNow(id)),
  seen: (id) => serial(() => markSeen(id)),
};
