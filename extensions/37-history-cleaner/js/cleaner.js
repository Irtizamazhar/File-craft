/* Editgoo History Cleaner – history search and delete helpers, shared by the popup and the service worker
   (window.HC / self.HC). Needs the optional "history" permission; nothing here leaves the device. */
(() => {
  'use strict';
  const DAY = 24 * 60 * 60 * 1000;

  /** "https://www.Example.com/x" or "www.example.com" → "example.com" (subdomains are included when matching). */
  function normalizeSite(input) {
    let text = String(input || '').trim().toLowerCase();
    if (!text) return '';
    if (!/^[a-z][a-z0-9+.-]*:\/\//.test(text)) text = `http://${text}`;
    try {
      const host = new URL(text).hostname.replace(/^www\./, '').replace(/\.$/, '');
      return /^[a-z0-9.-]+$|^\[[0-9a-f:]+\]$/.test(host) ? host : '';
    } catch { return ''; }
  }

  function hostOf(url) {
    try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
  }

  function matchesSite(url, site) {
    const host = hostOf(url);
    return !!host && !!site && (host === site || host.endsWith(`.${site}`));
  }

  const isKept = (url, whitelist = []) => whitelist.some((site) => matchesSite(url, site));

  /** All history items in a time range (newest first), read in pages so large histories work. */
  async function scan({ text = '', startTime = 0, endTime = Date.now(), limit = 50000 } = {}) {
    const out = [];
    const seen = new Set();
    let end = endTime;
    for (let round = 0; round < 200 && out.length < limit; round++) {
      const page = await chrome.history.search({ text, startTime, endTime: end, maxResults: 1000 });
      const fresh = page.filter((item) => !seen.has(item.id));
      for (const item of fresh) { seen.add(item.id); out.push(item); }
      if (page.length < 1000) break;
      const oldest = Math.min(...page.map((i) => i.lastVisitTime || end));
      end = fresh.length ? oldest : end - 1;
      if (end <= startTime) break;
    }
    return out;
  }

  /** History entries of one site (and its subdomains). */
  async function findBySite(site) {
    if (!site) return [];
    // The text search is fast but word-based; fall back to a full scan when it finds nothing (e.g. IP addresses).
    let items = (await chrome.history.search({ text: site, startTime: 0, maxResults: 10000 })).filter((i) => matchesSite(i.url, site));
    if (!items.length) items = (await scan()).filter((i) => matchesSite(i.url, site));
    return items;
  }

  async function deleteUrls(items) {
    for (const item of items) await chrome.history.deleteUrl({ url: item.url });
    return items.length;
  }

  async function deleteBySite(site) {
    let total = 0;
    for (let round = 0; round < 10; round++) {
      const items = await findBySite(site);
      if (!items.length) break;
      total += await deleteUrls(items);
    }
    return total;
  }

  /** What a range delete would remove, honouring the keep list. */
  async function previewRange(startTime, endTime, whitelist = []) {
    const items = await scan({ startTime, endTime });
    const kept = items.filter((i) => isKept(i.url, whitelist));
    return { remove: items.length - kept.length, kept: kept.length };
  }

  /**
   * Delete history between two times. Without a keep list Chrome deletes exactly the visits in the range.
   * With a keep list, pages are removed one by one (all visits of each removed page), skipping kept sites.
   */
  async function deleteRange(startTime, endTime, whitelist = []) {
    if (!whitelist.length) {
      const count = (await scan({ startTime, endTime })).length;
      await chrome.history.deleteRange({ startTime, endTime });
      return { removed: count, kept: 0 };
    }
    const items = await scan({ startTime, endTime });
    const remove = items.filter((i) => !isKept(i.url, whitelist));
    await deleteUrls(remove);
    return { removed: remove.length, kept: items.length - remove.length };
  }

  async function search(text, max = 200) {
    const query = String(text || '').trim();
    if (!query) return [];
    return chrome.history.search({ text: query, startTime: 0, maxResults: max });
  }

  /**
   * Scheduled cleanup: delete history older than `days`, except kept sites. `now` can be passed in for tests.
   * With a keep list only pages whose LAST visit is older than the limit are removed, so recent visits are never lost.
   */
  async function autoClean({ days = 30, whitelist = [], now = Date.now() } = {}) {
    const cutoff = now - days * DAY;
    if (!whitelist.length) {
      const count = (await scan({ startTime: 0, endTime: cutoff })).length;
      await chrome.history.deleteRange({ startTime: 0, endTime: cutoff });
      return { removed: count, kept: 0, cutoff };
    }
    const items = (await scan({ startTime: 0, endTime: cutoff })).filter((i) => (i.lastVisitTime || 0) < cutoff);
    const remove = items.filter((i) => !isKept(i.url, whitelist));
    await deleteUrls(remove);
    return { removed: remove.length, kept: items.length - remove.length, cutoff };
  }

  const RANGES = {
    hour: () => [Date.now() - 60 * 60 * 1000, Date.now()],
    day: () => [Date.now() - DAY, Date.now()],
    week: () => [Date.now() - 7 * DAY, Date.now()],
    month: () => [Date.now() - 28 * DAY, Date.now()],
    all: () => [0, Date.now()],
  };

  const DEFAULTS = { whitelist: [], autoClean: false, autoDays: 30 };

  (typeof self !== 'undefined' ? self : window).HC = {
    DAY, DEFAULTS, RANGES, normalizeSite, hostOf, matchesSite, isKept, scan, findBySite, deleteBySite,
    previewRange, deleteRange, search, autoClean,
  };
})();
