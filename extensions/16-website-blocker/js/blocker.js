/* Editgoo Website Blocker – shared logic (service worker, popup, block page). No network, no page access. */
(() => {
  'use strict';
  const DEFAULT_POMO = { focus: 25, short: 5, long: 15, longEvery: 4 };
  const DEFAULT_SCHEDULE = { days: [1, 2, 3, 4, 5], ranges: [{ start: '09:00', end: '17:00' }] };
  const MODES = ['always', 'schedule', 'focus'];

  const isIp = (h) => /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':');

  /** "https://www.YouTube.com/watch?v=1" → "youtube.com"; '' when it is not a site name. */
  function normalizeSite(input) {
    let text = String(input || '').trim().toLowerCase();
    if (!text) return '';
    text = text.replace(/^\*\./, '');
    let url;
    try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(text) ? text : `http://${text}`); } catch { return ''; }
    if (!/^https?:$/.test(url.protocol)) return '';
    let host = url.hostname;
    host = host.replace(/^www\./, '').replace(/\.$/, '');
    if (!host || host.length > 253) return '';
    if (isIp(host) || host === 'localhost') return host;
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || host.split('.').some((p) => !p || p.startsWith('-') || p.endsWith('-'))) return '';
    return host;
  }

  /** Match patterns Chrome needs so the block page can replace this site (and its subdomains). */
  const originsFor = (site) => (isIp(site) || site === 'localhost' ? [`*://${site}/*`] : [`*://${site}/*`, `*://*.${site}/*`]);

  const toMinutes = (hhmm) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  };
  const validRange = (r) => r && toMinutes(r.start) !== null && toMinutes(r.end) !== null && toMinutes(r.start) !== toMinutes(r.end);
  const midnight = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const at = (dayStart, minutes) => { const d = new Date(dayStart); d.setHours(0, minutes, 0, 0); return d.getTime(); };

  /** The [from, to) windows of the schedule that touch the 9 days around `now` (overnight ranges run past midnight). */
  function windows(schedule, now) {
    const out = [];
    const days = new Set(schedule?.days || []);
    for (let d = -1; d <= 8; d += 1) {
      const date = new Date(midnight(now));
      date.setDate(date.getDate() + d);
      const start0 = date.getTime();
      if (!days.has(date.getDay())) continue;
      for (const r of schedule.ranges || []) {
        if (!validRange(r)) continue;
        const s = toMinutes(r.start);
        const e = toMinutes(r.end);
        const next = new Date(start0); next.setDate(next.getDate() + 1);
        out.push({ from: at(start0, s), to: e > s ? at(start0, e) : at(next.getTime(), e) });
      }
    }
    return out;
  }
  const inSchedule = (schedule, now = Date.now()) => windows(schedule, now).some((w) => now >= w.from && now < w.to);
  /** When the window we are in ends (joined with windows that start right when it ends). */
  function scheduleEnd(schedule, now = Date.now()) {
    const all = windows(schedule, now);
    let end = null;
    for (const w of all) if (now >= w.from && now < w.to) end = Math.max(end || 0, w.to);
    if (end === null) return null;
    for (let grew = true; grew;) { grew = false; for (const w of all) if (w.from <= end && w.to > end) { end = w.to; grew = true; } }
    return end;
  }
  /** The next moment the schedule starts or stops blocking, or null. */
  function nextBoundary(schedule, now = Date.now()) {
    let best = null;
    for (const w of windows(schedule, now)) for (const t of [w.from, w.to]) if (t > now && (best === null || t < best)) best = t;
    return best;
  }

  // ------------------------------------------------------------------ Pomodoro
  const idle = () => ({ phase: 'idle', count: 0 });
  const minutesOf = (phase, pomo) => ({ focus: pomo.focus, short: pomo.short, long: pomo.long }[phase] || 0);
  function startFocus(timer, pomo, now = Date.now()) {
    return { phase: 'focus', count: timer && timer.phase !== 'idle' ? timer.count || 0 : 0, startedAt: now, endsAt: now + pomo.focus * 60000 };
  }
  /** Focus → short break (or long break every `longEvery` sessions) → focus … */
  function advance(timer, pomo, now = Date.now()) {
    if (!timer || timer.phase === 'idle') return timer || idle();
    if (timer.phase === 'focus') {
      const count = (timer.count || 0) + 1;
      const phase = count % pomo.longEvery === 0 ? 'long' : 'short';
      return { phase, count, startedAt: now, endsAt: now + minutesOf(phase, pomo) * 60000 };
    }
    return { phase: 'focus', count: timer.count || 0, startedAt: now, endsAt: now + pomo.focus * 60000 };
  }
  const msLeft = (timer, now = Date.now()) => (timer && timer.phase !== 'idle' ? Math.max(0, timer.endsAt - now) : 0);
  const minutesLeft = (timer, now = Date.now()) => Math.ceil(msLeft(timer, now) / 60000);
  const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const focusActive = (timer, now = Date.now()) => !!timer && timer.phase === 'focus' && timer.endsAt > now;

  function clampInt(v, min, max, fallback) { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; }
  function withDefaults(data = {}) {
    const pomo = { ...DEFAULT_POMO, ...(data.pomo || {}) };
    return {
      sites: Array.isArray(data.sites) ? data.sites : [],
      enabled: data.enabled !== false,
      mode: MODES.includes(data.mode) ? data.mode : 'always',
      schedule: data.schedule && Array.isArray(data.schedule.days) ? data.schedule : DEFAULT_SCHEDULE,
      pomo: { focus: clampInt(pomo.focus, 1, 180, 25), short: clampInt(pomo.short, 1, 60, 5), long: clampInt(pomo.long, 1, 120, 15), longEvery: clampInt(pomo.longEvery, 2, 12, 4) },
      timer: data.timer && data.timer.phase ? data.timer : idle(),
    };
  }

  /** Why the list is blocked right now: 'focus', 'always', 'schedule' or null. A focus session always blocks. */
  function reason(state, now = Date.now()) {
    if (!state.sites.length) return null;
    if (focusActive(state.timer, now)) return 'focus';
    if (!state.enabled) return null;
    if (state.mode === 'always') return 'always';
    if (state.mode === 'schedule' && inSchedule(state.schedule, now)) return 'schedule';
    return null;
  }

  /** One redirect rule per site: top-level page loads of the site (and its subdomains) go to the block page. */
  const toRules = (sites, why) => sites.map((site, i) => ({
    id: i + 1,
    priority: 1,
    action: { type: 'redirect', redirect: { extensionPath: `/pages/blocked.html?site=${encodeURIComponent(site)}&reason=${why}` } },
    condition: { requestDomains: [site], resourceTypes: ['main_frame'] },
  }));

  const REASONS = { focus: 'You are in a focus session.', schedule: 'This site is blocked on your schedule.', always: 'This site is on your block list.' };
  const LINES = [
    'Small steps, done daily, add up to big results.',
    'The task in front of you deserves your full attention.',
    'Distractions can wait. Your goals cannot.',
    'Finish this one thing first. The internet will still be there.',
    'Deep work now means free time later.',
    'You blocked this for a reason. Trust past you.',
    'One focused hour beats a distracted day.',
    'Progress, not perfection. Keep going.',
    'Close the loop on what you started.',
    'Your future self will thank you for this.',
  ];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  (typeof self !== 'undefined' ? self : window).WB = {
    DEFAULT_POMO, DEFAULT_SCHEDULE, MODES, REASONS, LINES, DAY_NAMES,
    normalizeSite, originsFor, isIp, toMinutes, validRange, inSchedule, scheduleEnd, nextBoundary,
    idle, startFocus, advance, msLeft, minutesLeft, clock, focusActive, withDefaults, reason, toRules,
  };
})();
