/* Price Tracker service worker: scheduled price checks, notifications, offscreen parsing.
   A check fetches the product page (no cookies, 20 s timeout) only when the user granted access to that site,
   parses it in an offscreen document (DOMParser) with the same extraction order as the popup, and records the price.
   If the price cannot be read, the item says so instead of storing a wrong number. */
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/price.js');
const P = self.PriceTools;
const ALARM = 'price-check';
const FETCH_TIMEOUT = 20000;
const MAX_HTML = 3000000;

const getItems = async () => (await chrome.storage.local.get('items')).items || [];
const setItems = (items) => chrome.storage.local.set({ items });
let chain = Promise.resolve();
const serial = (fn) => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };
const originPattern = (url) => { const u = new URL(url); return `${u.protocol}//${u.hostname}/*`; };
const sameUrl = (a, b) => String(a).split('#')[0] === String(b).split('#')[0];

// ---------------------------------------------------------------- offscreen parsing
async function ensureOffscreen() {
  if (chrome.offscreen.hasDocument && (await chrome.offscreen.hasDocument())) return;
  try {
    await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['DOM_PARSER'], justification: 'Read the price from product pages fetched for price checks.' });
  } catch (err) {
    if (!/single offscreen|already exists/i.test(String(err && err.message))) throw err;
  }
}

async function parseHtml(html, item) {
  await ensureOffscreen();
  return chrome.runtime.sendMessage({ target: 'offscreen', type: 'parse', html, url: item.url, selector: item.selector || '', method: item.method || '' });
}

// ---------------------------------------------------------------- items
/** Add or update a tracked product. The first history point is the price seen on the page. */
async function trackNow(input, now = Date.now()) {
  const items = await getItems();
  const existing = items.find((i) => sameUrl(i.url, input.url));
  const interval = [6, 12, 24].includes(Number(input.intervalHours)) ? Number(input.intervalHours) : 12;
  const fields = {
    url: input.url, title: String(input.title || input.url).slice(0, 200), currency: input.currency || '',
    method: input.method || '', selector: input.selector || '', target: Number(input.target) > 0 ? Number(input.target) : null,
    intervalHours: interval,
  };
  let item;
  if (existing) {
    item = Object.assign(existing, fields);
  } else {
    item = {
      id: `i${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, ...fields, added: now,
      history: [], current: null, lowest: null, status: 'new', statusText: '', lastCheck: null, nextCheck: now + interval * 3600000,
    };
    items.push(item);
  }
  if (Number(input.price) > 0) {
    const rec = P.recordPrice(item, Number(input.price), now);
    Object.assign(item, { history: rec.history, current: Number(input.price), lowest: rec.lowest, status: 'ok', statusText: '', lastCheck: now });
  }
  await setItems(items);
  return item;
}

async function notify(item, price, rec) {
  const money = (v) => P.formatMoney(v, item.currency);
  let title = '';
  let message = '';
  if (rec.target) { title = 'Target price reached'; message = `${item.title} is now ${money(price)} (your target: ${money(item.target)}).`; }
  else if (rec.drop) { title = 'Price drop'; message = `${item.title} is now ${money(price)}, was ${money(rec.last)} (${(((price - rec.last) / rec.last) * 100).toFixed(1)}%).`; }
  if (!title) return null;
  const id = `price:${item.id}:${Date.now()}`;
  const { links = {} } = await chrome.storage.session.get('links');
  links[id] = item.url;
  await chrome.storage.session.set({ links });
  await chrome.notifications.create(id, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title, message, priority: 1 });
  return id;
}

/** Check one product now. Returns the updated item. */
async function checkNow(id, now = Date.now()) {
  const item = (await getItems()).find((i) => i.id === id);
  if (!item) return null;
  let update;
  let rec = null;
  let price = null;
  if (!(await chrome.permissions.contains({ origins: [originPattern(item.url)] }))) {
    update = { status: 'no-access', statusText: 'Automatic checks need access to this site.' };
  } else {
    try {
      const res = await fetch(item.url, { credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(FETCH_TIMEOUT) });
      if (!res.ok) {
        update = { status: 'error', statusText: `The site answered HTTP ${res.status}${res.status === 403 || res.status === 429 ? ' (it may block automatic checks)' : ''}.` };
      } else {
        const html = (await res.text()).slice(0, MAX_HTML);
        const parsed = await parseHtml(html, item);
        const r = parsed && parsed.result;
        if (!r) update = { status: 'unreadable', statusText: "Couldn't read the price. The page may build it with JavaScript, need a login, or block automatic visits." };
        else if (item.currency && r.currency && r.currency !== item.currency) update = { status: 'unreadable', statusText: `Couldn't read the price: the page now shows ${r.currency} instead of ${item.currency}.` };
        else {
          price = r.price;
          rec = P.recordPrice(item, price, now);
          update = { status: 'ok', statusText: '', current: price, history: rec.history, lowest: rec.lowest };
        }
      }
    } catch (err) {
      const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
      update = { status: 'error', statusText: timedOut ? 'The site did not answer within 20 seconds.' : 'Network error: the site could not be reached.' };
    }
  }
  Object.assign(update, { lastCheck: now, nextCheck: now + item.intervalHours * 3600000 });
  const items = await getItems(); // re-read: the list may have changed while fetching
  const target = items.find((i) => i.id === id);
  if (!target) return null;
  Object.assign(target, update);
  await setItems(items);
  if (rec) await notify(target, price, rec);
  return target;
}

async function checkDue(now = Date.now()) {
  const due = (await getItems()).filter((i) => !i.nextCheck || i.nextCheck <= now);
  for (const item of due) await checkNow(item.id, now); // one at a time, politely
  return due.length;
}

// ---------------------------------------------------------------- events
const setup = () => chrome.alarms.get(ALARM).then((a) => { if (!a) chrome.alarms.create(ALARM, { periodInMinutes: 30, delayInMinutes: 1 }); });
chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === ALARM) serial(() => checkDue()); });

// Access granted later (popup closed during the prompt, or "Allow" in the list): check those products.
chrome.permissions.onAdded.addListener(() => serial(async () => {
  for (const item of await getItems()) {
    if (item.status === 'no-access' && (await chrome.permissions.contains({ origins: [originPattern(item.url)] }))) await checkNow(item.id);
  }
}));

chrome.notifications.onClicked.addListener(async (id) => {
  const { links = {} } = await chrome.storage.session.get('links');
  if (links[id]) chrome.tabs.create({ url: links[id] });
  chrome.notifications.clear(id);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target === 'offscreen') return false;
  if (msg.type === 'track') { serial(() => trackNow(msg.item)).then(sendResponse, (e) => sendResponse({ error: String(e) })); return true; }
  if (msg.type === 'check') { serial(() => checkNow(msg.id)).then(sendResponse, (e) => sendResponse({ error: String(e) })); return true; }
  if (msg.type === 'picked' && sender.tab) {
    // The element picker runs in the page; remember the choice for this tab until the popup is opened again.
    chrome.storage.session.get('picks').then(({ picks = {} }) => {
      picks[sender.tab.id] = { url: msg.url, selector: msg.selector, price: msg.price, currency: msg.currency, text: msg.text, at: Date.now() };
      return chrome.storage.session.set({ picks });
    }).then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

// Exported for tests (fake clocks).
self.priceTracker = {
  track: (item, now) => serial(() => trackNow(item, now)),
  check: (id, now) => serial(() => checkNow(id, now)),
  checkDue: (now) => serial(() => checkDue(now)),
};
