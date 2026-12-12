/* Multi Search core: default sites, URL building, validation and storage. Classic script used by the popup,
   the confirm page and the service worker (importScripts). Defines self.MS. */
(() => {
  'use strict';
  const MS = {};

  MS.CATEGORIES = ['Web', 'Reference', 'Video & images', 'Code', 'Shopping', 'News & social', 'Maps', 'Custom'];

  // %s is replaced with the encoded query. Site names are used only as labels inside the extension.
  MS.DEFAULT_ENGINES = [
    { id: 'google', name: 'Google', url: 'https://www.google.com/search?q=%s', category: 'Web' },
    { id: 'bing', name: 'Bing', url: 'https://www.bing.com/search?q=%s', category: 'Web' },
    { id: 'duckduckgo', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s', category: 'Web' },
    { id: 'brave', name: 'Brave Search', url: 'https://search.brave.com/search?q=%s', category: 'Web' },
    { id: 'startpage', name: 'Startpage', url: 'https://www.startpage.com/do/search?query=%s', category: 'Web' },
    { id: 'ecosia', name: 'Ecosia', url: 'https://www.ecosia.org/search?q=%s', category: 'Web' },
    { id: 'yahoo', name: 'Yahoo', url: 'https://search.yahoo.com/search?p=%s', category: 'Web' },
    { id: 'wikipedia', name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search=%s', category: 'Reference' },
    { id: 'wiktionary', name: 'Wiktionary', url: 'https://en.wiktionary.org/w/index.php?search=%s', category: 'Reference' },
    { id: 'scholar', name: 'Google Scholar', url: 'https://scholar.google.com/scholar?q=%s', category: 'Reference' },
    { id: 'wolfram', name: 'Wolfram|Alpha', url: 'https://www.wolframalpha.com/input?i=%s', category: 'Reference' },
    { id: 'archive', name: 'Internet Archive', url: 'https://archive.org/search?query=%s', category: 'Reference' },
    { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/results?search_query=%s', category: 'Video & images' },
    { id: 'images', name: 'Google Images', url: 'https://www.google.com/search?tbm=isch&q=%s', category: 'Video & images' },
    { id: 'vimeo', name: 'Vimeo', url: 'https://vimeo.com/search?q=%s', category: 'Video & images' },
    { id: 'github', name: 'GitHub', url: 'https://github.com/search?q=%s', category: 'Code' },
    { id: 'stackoverflow', name: 'Stack Overflow', url: 'https://stackoverflow.com/search?q=%s', category: 'Code' },
    { id: 'mdn', name: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/search?q=%s', category: 'Code' },
    { id: 'npm', name: 'npm', url: 'https://www.npmjs.com/search?q=%s', category: 'Code' },
    { id: 'pypi', name: 'PyPI', url: 'https://pypi.org/search/?q=%s', category: 'Code' },
    { id: 'amazon', name: 'Amazon', url: 'https://www.amazon.com/s?k=%s', category: 'Shopping' },
    { id: 'ebay', name: 'eBay', url: 'https://www.ebay.com/sch/i.html?_nkw=%s', category: 'Shopping' },
    { id: 'reddit', name: 'Reddit', url: 'https://www.reddit.com/search/?q=%s', category: 'News & social' },
    { id: 'news', name: 'Google News', url: 'https://news.google.com/search?q=%s', category: 'News & social' },
    { id: 'hackernews', name: 'Hacker News', url: 'https://hn.algolia.com/?q=%s', category: 'News & social' },
    { id: 'maps', name: 'Google Maps', url: 'https://www.google.com/maps/search/%s', category: 'Maps' },
    { id: 'osm', name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/search?query=%s', category: 'Maps' },
  ];

  MS.DEFAULT_GROUPS = [
    { id: 'g-web', name: 'Web', engineIds: ['google', 'bing', 'duckduckgo'] },
    { id: 'g-research', name: 'Research', engineIds: ['wikipedia', 'scholar', 'wolfram'] },
    { id: 'g-code', name: 'Code', engineIds: ['github', 'stackoverflow', 'mdn'] },
    { id: 'g-shopping', name: 'Shopping', engineIds: ['amazon', 'ebay'] },
    { id: 'g-video', name: 'Video', engineIds: ['youtube', 'vimeo'] },
  ];

  MS.DEFAULT_SELECTED = ['google', 'bing', 'duckduckgo', 'wikipedia'];
  MS.DEFAULT_SETTINGS = { openMode: 'background', confirmOver: 10 };
  MS.HARD_LIMIT = 50;

  const clone = (v) => JSON.parse(JSON.stringify(v));

  MS.newId = (prefix = 'c') => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  /** Replaces every %s with the URL-encoded query. */
  MS.buildUrl = (template, query) => String(template).replace(/%s/g, encodeURIComponent(String(query).trim()));

  /** Returns an error message, or '' when the template is a valid http(s) URL containing %s. */
  MS.validateTemplate = (template) => {
    const t = String(template || '').trim();
    if (!t) return 'Enter the search address.';
    if (!t.includes('%s')) return 'The address must contain %s where the search words go.';
    let url;
    try { url = new URL(t.replace(/%s/g, 'test')); } catch { return 'This is not a valid web address.'; }
    if (!/^https?:$/.test(url.protocol)) return 'Only http:// and https:// addresses are allowed.';
    if (!url.hostname) return 'This is not a valid web address.';
    return '';
  };

  MS.validateName = (name, engines = [], ignoreId = '') => {
    const n = String(name || '').trim();
    if (!n) return 'Enter a name.';
    if (n.length > 40) return 'Use 40 characters or fewer.';
    if (engines.some((e) => e.id !== ignoreId && e.name.toLowerCase() === n.toLowerCase())) return 'A site with this name already exists.';
    return '';
  };

  /** "code: react hooks" -> { group, query } when a group with that name exists. */
  MS.parseGroupPrefix = (text, groups = []) => {
    const m = String(text || '').match(/^\s*([^:]{1,40}):\s*(.*)$/);
    if (m) {
      const group = groups.find((g) => g.name.toLowerCase() === m[1].trim().toLowerCase());
      if (group) return { group, query: m[2].trim() };
    }
    return { group: null, query: String(text || '').trim() };
  };

  MS.KEYS = { engines: 'ms:engines', selected: 'ms:selected', groups: 'ms:groups', settings: 'ms:settings' };

  MS.load = async () => {
    const data = await chrome.storage.local.get(Object.values(MS.KEYS));
    const engines = Array.isArray(data[MS.KEYS.engines]) ? data[MS.KEYS.engines] : clone(MS.DEFAULT_ENGINES);
    const ids = new Set(engines.map((e) => e.id));
    const selected = (Array.isArray(data[MS.KEYS.selected]) ? data[MS.KEYS.selected] : clone(MS.DEFAULT_SELECTED)).filter((id) => ids.has(id));
    const groups = (Array.isArray(data[MS.KEYS.groups]) ? data[MS.KEYS.groups] : clone(MS.DEFAULT_GROUPS))
      .map((g) => ({ ...g, engineIds: g.engineIds.filter((id) => ids.has(id)) }));
    const settings = { ...MS.DEFAULT_SETTINGS, ...(data[MS.KEYS.settings] || {}) };
    return { engines, selected, groups, settings };
  };

  /** Saves any of { engines, selected, groups, settings }. */
  MS.save = (partial) => {
    const out = {};
    for (const [name, key] of Object.entries(MS.KEYS)) if (partial[name] !== undefined) out[key] = partial[name];
    return chrome.storage.local.set(out);
  };

  /** Default sites back (edited ones reset), custom sites kept. */
  MS.restoreDefaults = (engines) => [...clone(MS.DEFAULT_ENGINES), ...engines.filter((e) => !MS.DEFAULT_ENGINES.some((d) => d.id === e.id))];

  MS.escapeXml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

  (typeof self !== 'undefined' ? self : globalThis).MS = MS;
})();
