/* Editgoo Snooze Tabs: preset times, formatting and the snoozed-tab store, shared by the popup and the service worker.
   Classic script: defines self.Snooze. Times are local times of this computer. */
(() => {
  'use strict';

  const DEFAULTS = Object.freeze({
    morning: '09:00',  // "Tomorrow", "This weekend" and "Next week" reopen at this time
    evening: '18:00',  // "This evening"
    laterHours: 3,     // "Later today" = now + this many hours
    notify: true,      // notification when a snoozed tab comes back
  });
  const MIN_DELAY = 30 * 1000; // snoozing for less than 30 s makes no sense

  const parseTime = (hhmm) => {
    const [h, m] = String(hhmm || '').split(':').map(Number);
    return [Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0];
  };

  /** Date at hh:mm local time, addDays days after `date` (DST safe: uses calendar days, not 24 h steps). */
  function at(date, hhmm, addDays = 0) {
    const d = new Date(date);
    d.setDate(d.getDate() + addDays);
    const [h, m] = parseTime(hhmm);
    d.setHours(h, m, 0, 0);
    return d;
  }

  /** Preset wake times for `now`: [{ id, label, when }]. */
  function presets(now = new Date(), settings = DEFAULTS) {
    const s = { ...DEFAULTS, ...settings };
    const list = [];
    const later = new Date(now.getTime() + s.laterHours * 3600e3);
    later.setSeconds(0, 0);
    list.push({ id: 'later', label: later.toDateString() === now.toDateString() ? 'Later today' : `In ${s.laterHours} hours`, when: later.getTime() });

    let evening = at(now, s.evening);
    const tonight = evening.getTime() - now.getTime() >= 30 * 60e3; // at least 30 minutes away
    if (!tonight) evening = at(now, s.evening, 1);
    list.push({ id: 'evening', label: tonight ? 'This evening' : 'Tomorrow evening', when: evening.getTime() });

    list.push({ id: 'tomorrow', label: 'Tomorrow', when: at(now, s.morning, 1).getTime() });

    const day = now.getDay(); // 0 = Sunday … 6 = Saturday
    let toSaturday = (6 - day + 7) % 7;
    let weekendLabel = day === 0 ? 'Next weekend' : 'This weekend';
    if (toSaturday === 0 && at(now, s.morning) <= now) { toSaturday = 7; weekendLabel = 'Next weekend'; }
    list.push({ id: 'weekend', label: weekendLabel, when: at(now, s.morning, toSaturday).getTime() });

    const toMonday = ((1 - day + 7) % 7) || 7;
    list.push({ id: 'week', label: 'Next week', when: at(now, s.morning, toMonday).getTime() });
    return list;
  }

  /** "Today 6:00 PM", "Tomorrow 9:00 AM", "Sat 9:00 AM", "Dec 24, 9:00 AM". */
  function formatWhen(ts, now = Date.now()) {
    const d = new Date(ts);
    const n = new Date(now);
    const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const days = Math.round((at(d, '00:00') - at(n, '00:00')) / 86400e3);
    if (days === 0) return `Today ${time}`;
    if (days === 1) return `Tomorrow ${time}`;
    if (days > 1 && days < 7) return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${time}`;
    const opts = { month: 'short', day: 'numeric' };
    if (d.getFullYear() !== n.getFullYear()) opts.year = 'numeric';
    return `${d.toLocaleDateString(undefined, opts)}, ${time}`;
  }

  /** "in 25 min", "in 3 h", "in 4 days". */
  function relative(ts, now = Date.now()) {
    const diff = ts - now;
    if (diff < 60e3) return diff <= 0 ? 'due now' : 'in under a minute';
    const min = Math.round(diff / 60e3);
    if (min < 60) return `in ${min} min`;
    const hours = Math.round(diff / 3600e3);
    if (hours < 48) return `in ${hours} h`;
    return `in ${Math.round(diff / 86400e3)} days`;
  }

  /** Value for <input type="datetime-local"> (local time, minutes). */
  function toInputValue(ts) {
    const d = new Date(ts);
    const pad = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  /** Parses a datetime-local value as local time; NaN when empty or invalid. */
  const fromInputValue = (value) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value || '') ? new Date(value).getTime() : NaN);

  const isSnoozable = (url) => /^https?:\/\//i.test(url || '');
  const safeIcon = (url) => (/^(https?:|data:image\/)/i.test(url || '') && url.length < 8192 ? url : '');

  // ---------------------------------------------------------------- store (chrome.storage.local)
  async function getSettings() {
    const { settings } = await chrome.storage.local.get('settings');
    return { ...DEFAULTS, ...(settings || {}) };
  }
  async function saveSettings(patch) {
    const next = { ...(await getSettings()), ...patch };
    await chrome.storage.local.set({ settings: next });
    return next;
  }
  async function getItems() {
    const { snoozed = [] } = await chrome.storage.local.get('snoozed');
    return snoozed;
  }
  async function setItems(items) {
    await chrome.storage.local.set({ snoozed: [...items].sort((a, b) => a.wakeAt - b.wakeAt) });
  }
  const alarmName = (id) => `snooze-${id}`;
  const schedule = (item) => chrome.alarms.create(alarmName(item.id), { when: Math.max(item.wakeAt, Date.now() + 1000) });

  /** Saves a snoozed page and schedules its alarm. */
  async function add(page, wakeAt) {
    if (!isSnoozable(page.url)) throw new Error('Only web pages (http and https) can be snoozed.');
    if (!(wakeAt > Date.now() + MIN_DELAY)) throw new Error('Pick a time in the future.');
    const item = {
      id: crypto.randomUUID(),
      url: page.url,
      title: String(page.title || page.url).slice(0, 300),
      favIconUrl: safeIcon(page.favIconUrl),
      createdAt: Date.now(),
      wakeAt,
    };
    await setItems([...(await getItems()), item]);
    await schedule(item);
    return item;
  }

  async function reschedule(id, wakeAt) {
    if (!(wakeAt > Date.now() + MIN_DELAY)) throw new Error('Pick a time in the future.');
    const items = await getItems();
    const item = items.find((i) => i.id === id);
    if (!item) throw new Error('This snoozed tab no longer exists.');
    item.wakeAt = wakeAt;
    await setItems(items);
    await schedule(item);
    return item;
  }

  async function remove(id) {
    await setItems((await getItems()).filter((i) => i.id !== id));
    await chrome.alarms.clear(alarmName(id));
  }

  const api = {
    DEFAULTS, MIN_DELAY, at, presets, formatWhen, relative, toInputValue, fromInputValue, isSnoozable, safeIcon,
    getSettings, saveSettings, getItems, setItems, alarmName, schedule, add, reschedule, remove,
  };
  (typeof self !== 'undefined' ? self : globalThis).Snooze = api;
})();
