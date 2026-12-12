/* Editgoo Duplicate Tab Closer: duplicate detection shared by the popup and the service worker.
   Classic script: defines self.Dupes (window.Dupes in the popup). Pure functions, no Chrome API calls. */
(() => {
  'use strict';

  const DEFAULTS = Object.freeze({
    ignoreHash: true,      // example.com/page#top = example.com/page
    ignoreQuery: false,    // example.com/page?ref=x = example.com/page
    ignoreWww: true,       // www.example.com = example.com
    ignoreSlash: true,     // example.com/page/ = example.com/page
    acrossWindows: true,   // compare tabs of all windows (off: only tabs in the same window)
    keep: 'active',        // copy kept by "Keep one per URL": active | pinned | oldest | newest
    protectPinned: true,   // pinned tabs are never closed automatically
    prevent: false,        // close a newly opened tab when its page is already open
    notify: false,         // notification when prevention closes a tab (optional "notifications" permission)
    badge: true,           // number of extra copies on the toolbar icon
  });

  const tabUrl = (tab) => tab.url || tab.pendingUrl || '';

  /** Comparable form of a URL, or null for pages that are never treated as duplicates (new tab, chrome://, …). */
  function normalize(url, opts = DEFAULTS) {
    let u;
    try { u = new URL(url); } catch { return null; }
    if (!/^(https?|file):$/.test(u.protocol)) return null;
    let host = u.hostname; // URL already lower-cases the host
    if (opts.ignoreWww) host = host.replace(/^www\./, '');
    let path = u.pathname;
    if (opts.ignoreSlash) path = path.replace(/\/+$/, '');
    const search = opts.ignoreQuery ? '' : u.search;
    const hash = opts.ignoreHash ? '' : u.hash;
    return `${u.protocol}//${host}${u.port ? `:${u.port}` : ''}${path}${search}${hash}`;
  }

  /** Group key of a tab. Private (incognito) tabs are never grouped with normal tabs. */
  function keyFor(tab, opts = DEFAULTS) {
    const norm = normalize(tabUrl(tab), opts);
    if (!norm) return null;
    return `${tab.incognito ? 'private' : 'normal'}|${opts.acrossWindows ? 'all' : tab.windowId}|${norm}`;
  }

  // Sort keys: smaller value = better candidate to keep.
  const BY = {
    focused: (o) => (t) => (t.active && t.windowId === o.focusedWindowId ? 0 : 1),
    active: () => (t) => (t.active ? 0 : 1),
    pinned: () => (t) => (t.pinned ? 0 : 1),
    recent: () => (t) => -(t.lastAccessed || 0),
    oldest: () => (t) => t.id, // tab ids grow in the order tabs are opened during a browser session
    newest: () => (t) => -t.id,
  };
  const ORDER = {
    active: ['focused', 'active', 'pinned', 'recent', 'oldest'],
    pinned: ['pinned', 'focused', 'active', 'oldest'],
    oldest: ['oldest'],
    newest: ['newest'],
  };

  /** Copies of one page, best tab to keep first. opts.focusedWindowId marks the window the user is in. */
  function sortForKeep(tabs, opts = DEFAULTS) {
    const keys = (ORDER[opts.keep] || ORDER.active).map((name) => BY[name](opts));
    return [...tabs].sort((a, b) => {
      for (const key of keys) {
        const diff = key(a) - key(b);
        if (diff) return diff;
      }
      return 0;
    });
  }

  /** Groups of tabs that show the same page: [{ key, url, tabs (keep first), keep }], biggest groups first. */
  function findGroups(tabs, opts = DEFAULTS) {
    const map = new Map();
    for (const tab of tabs) {
      const key = keyFor(tab, opts);
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(tab);
    }
    const groups = [];
    for (const [key, list] of map) {
      if (list.length < 2) continue;
      const sorted = sortForKeep(list, opts);
      groups.push({ key, url: normalize(tabUrl(sorted[0]), opts), tabs: sorted, keep: sorted[0] });
    }
    return groups.sort((a, b) => b.tabs.length - a.tabs.length || a.url.localeCompare(b.url));
  }

  /** Tabs "Keep one per URL" closes: every copy except the kept one (pinned copies stay when protected). */
  function extras(groups, opts = DEFAULTS) {
    return groups.flatMap((g) => g.tabs.filter((t) => t !== g.keep && !(opts.protectPinned && t.pinned)));
  }

  /** Number of extra copies (what the toolbar badge shows). */
  const extraCount = (groups) => groups.reduce((n, g) => n + g.tabs.length - 1, 0);

  /** Short label for a normalised URL (no protocol). */
  const label = (norm) => String(norm || '').replace(/^https?:\/\//, '').replace(/^file:\/\//, 'file: ');

  const api = { DEFAULTS, tabUrl, normalize, keyFor, sortForKeep, findGroups, extras, extraCount, label };
  (typeof self !== 'undefined' ? self : globalThis).Dupes = api;
})();
