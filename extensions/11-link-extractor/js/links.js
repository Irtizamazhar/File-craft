/* Link Extractor: pure helpers (no DOM, no chrome.* calls) so they can be unit tested.
   Defines self.LinkTools in the popup (classic script). */
(function (root) {
  'use strict';

  // Second-level labels used under country domains (example.co.uk, example.com.pk ...).
  // This is a small built-in rule, not the full Public Suffix List.
  const SECOND_LEVEL = new Set(['co', 'com', 'net', 'org', 'gov', 'edu', 'ac', 'or', 'ne', 'go', 'gob', 'mil', 'nic', 'ltd', 'plc', 'sch', 'nhs', 'info', 'biz', 'web', 'gen', 'firm', 'ind', 'res']);

  /** "Registrable" part of a host name: blog.example.co.uk -> example.co.uk, www.example.com -> example.com. */
  function baseDomain(host) {
    const h = String(host || '').toLowerCase().replace(/\.$/, '');
    if (!h || !h.includes('.') || h.includes(':') || h.includes('[') || /^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return h;
    const parts = h.split('.');
    if (parts.length <= 2) return h;
    const last = parts[parts.length - 1];
    const second = parts[parts.length - 2];
    const keep = last.length === 2 && SECOND_LEVEL.has(second) ? 3 : 2;
    return parts.slice(-keep).join('.');
  }

  const withoutHash = (u) => `${u.origin}${u.pathname}${u.search}`;

  /**
   * Link type: internal | external | email | phone | anchor | other.
   * raw is the href attribute as written in the page (used to spot "#..." links).
   */
  function classify(url, pageUrl, raw = '') {
    let u;
    try { u = new URL(url); } catch { return 'other'; }
    if (u.protocol === 'mailto:') return 'email';
    if (u.protocol === 'tel:' || u.protocol === 'sms:' || u.protocol === 'callto:') return 'phone';
    let page = null;
    try { page = new URL(pageUrl); } catch { /* unknown page */ }
    if (String(raw).trim().startsWith('#')) return 'anchor';
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      if (!page) return 'external';
      if (u.hash && withoutHash(u) === withoutHash(page)) return 'anchor';
      if (page.protocol !== 'http:' && page.protocol !== 'https:') return 'external';
      return baseDomain(u.hostname) === baseDomain(page.hostname) ? 'internal' : 'external';
    }
    if (u.protocol === 'file:' && page && page.protocol === 'file:') return 'internal';
    return 'other';
  }

  const TYPE_LABELS = { internal: 'Internal', external: 'External', email: 'Email', phone: 'Phone', anchor: 'Same page', other: 'Other' };

  /** Turn raw collected links into rows with a type; dedupe by URL when asked (keeps the first text, counts occurrences). */
  function buildRows(rawLinks, pageUrl, { dedupe = true } = {}) {
    const rows = [];
    const byUrl = new Map();
    for (const link of rawLinks || []) {
      if (!link || !link.url) continue;
      const rel = String(link.rel || '').trim();
      const row = {
        url: link.url,
        text: String(link.text || '').trim(),
        rel,
        nofollow: /(^|\s)nofollow(\s|$)/i.test(rel),
        type: classify(link.url, pageUrl, link.raw),
        frame: !!link.frame,
        count: 1,
      };
      if (dedupe) {
        const existing = byUrl.get(row.url);
        if (existing) {
          existing.count += 1;
          if (!existing.text && row.text) existing.text = row.text;
          if (!existing.rel && row.rel) { existing.rel = row.rel; existing.nofollow = row.nofollow; }
          continue;
        }
        byUrl.set(row.url, row);
      }
      rows.push(row);
    }
    return rows;
  }

  function countByType(rows) {
    const counts = { all: rows.length, internal: 0, external: 0, email: 0, phone: 0, anchor: 0, other: 0 };
    for (const r of rows) counts[r.type] = (counts[r.type] || 0) + 1;
    counts.more = counts.email + counts.phone + counts.anchor + counts.other;
    return counts;
  }

  /** Filter by tab (all | internal | external | more) and a search text (matches URL or link text). */
  function filterRows(rows, tab = 'all', query = '') {
    const q = String(query || '').trim().toLowerCase();
    return rows.filter((r) => {
      if (tab === 'internal' && r.type !== 'internal') return false;
      if (tab === 'external' && r.type !== 'external') return false;
      if (tab === 'more' && (r.type === 'internal' || r.type === 'external')) return false;
      if (q && !r.url.toLowerCase().includes(q) && !r.text.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  /** Short label for a URL: host + path for web links, the address for mailto/tel. */
  function displayUrl(url) {
    try {
      const u = new URL(url);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        const rest = `${u.pathname === '/' ? '' : u.pathname}${u.search}${u.hash}`;
        return `${u.host}${rest || '/'}`;
      }
      return url.replace(/^(mailto|tel|sms):/i, '');
    } catch { return url; }
  }

  function csvRows(rows) {
    return [['url', 'text', 'type', 'rel', 'nofollow', 'occurrences'],
      ...rows.map((r) => [r.url, r.text, TYPE_LABELS[r.type] || r.type, r.rel, r.nofollow ? 'yes' : 'no', r.count])];
  }

  root.LinkTools = { baseDomain, classify, buildRows, countByType, filterRows, displayUrl, csvRows, TYPE_LABELS };
})(typeof self !== 'undefined' ? self : globalThis);
