/* Website Time Tracker: pure helpers shared by the service worker (importScripts), the popup and the limit page.
   No DOM and no chrome.* calls, so they can be unit tested. Defines self.TimeUtils. */
(function (root) {
  'use strict';

  const pad = (n) => String(n).padStart(2, '0');
  /** Local calendar day of a timestamp: YYYY-MM-DD. */
  const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  /** Timestamp of the next local midnight after ts. */
  const nextMidnight = (ts) => { const d = new Date(ts); d.setHours(24, 0, 0, 0); return d.getTime(); };

  /** Website name used for tracking: host name without "www.", only for http(s) pages. '' otherwise. */
  function hostOf(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return u.hostname.toLowerCase().replace(/^www\./, '');
    } catch { return ''; }
  }

  /** Turn what the user typed ("https://www.YouTube.com/watch", "youtube.com") into a host name, or ''. */
  function normalizeSite(input) {
    const t = String(input || '').trim().toLowerCase();
    if (!t) return '';
    const host = hostOf(/^[a-z]+:\/\//.test(t) ? t : `https://${t}`);
    return /^[a-z0-9.-]+$/.test(host) && host.includes('.') || host === 'localhost' ? host : '';
  }

  /** A limit on "youtube.com" also covers "m.youtube.com". */
  const matchesSite = (host, site) => !!host && !!site && (host === site || host.endsWith(`.${site}`));

  /** Add [from, to) to days[YYYY-MM-DD][host], split at local midnights. Mutates and returns days. */
  function addTime(days, host, from, to) {
    let t = from;
    while (t < to) {
      const end = Math.min(to, nextMidnight(t));
      const key = dayKey(t);
      days[key] = days[key] || {};
      days[key][host] = (days[key][host] || 0) + (end - t);
      t = end;
    }
    return days;
  }

  /** Time used today on a site (and its subdomains), plus an unsaved running session. */
  function usedOn(days, site, key, current, now) {
    let ms = 0;
    for (const [host, value] of Object.entries((days && days[key]) || {})) if (matchesSite(host, site)) ms += value;
    if (current && matchesSite(current.host, site) && now > current.start && dayKey(current.start) === key) ms += now - current.start;
    return ms;
  }

  /** Sorted [{host, ms}] for one day or several days. */
  function topSites(days, keys) {
    const totals = new Map();
    for (const key of keys) for (const [host, ms] of Object.entries((days && days[key]) || {})) totals.set(host, (totals.get(host) || 0) + ms);
    return [...totals.entries()].map(([host, ms]) => ({ host, ms })).sort((a, b) => b.ms - a.ms || a.host.localeCompare(b.host));
  }

  const dayTotal = (days, key) => Object.values((days && days[key]) || {}).reduce((a, b) => a + b, 0);

  /** The last n day keys ending today (oldest first). */
  function lastDays(n, now) {
    const keys = [];
    const d = new Date(now);
    d.setHours(12, 0, 0, 0); // noon avoids daylight-saving edge cases
    for (let i = n - 1; i >= 0; i--) keys.push(dayKey(d.getTime() - i * 86400000));
    return keys;
  }

  /** Remove days older than `keep` days. Returns the number of removed days. */
  function prune(days, keep, now) {
    const oldest = lastDays(keep, now)[0];
    let removed = 0;
    for (const key of Object.keys(days)) if (key < oldest) { delete days[key]; removed++; }
    return removed;
  }

  /** "2h 05m", "14m", "45s", "0m". */
  function fmt(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h) return `${h}h ${pad(m)}m`;
    if (m) return `${m}m`;
    return s ? `${s}s` : '0m';
  }

  function csvRows(days) {
    const rows = [['date', 'website', 'seconds', 'minutes']];
    for (const key of Object.keys(days).sort()) {
      for (const { host, ms } of topSites(days, [key])) rows.push([key, host, Math.round(ms / 1000), (ms / 60000).toFixed(1)]);
    }
    return rows;
  }

  root.TimeUtils = { dayKey, nextMidnight, hostOf, normalizeSite, matchesSite, addTime, usedOn, topSites, dayTotal, lastDays, prune, fmt, csvRows };
})(typeof self !== 'undefined' ? self : globalThis);
