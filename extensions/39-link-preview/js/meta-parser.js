/* Editgoo Link Preview – small HTML <head> metadata parser for the service worker (which has no DOMParser).
   Reads only <title>, <meta> (description, og:*, twitter:*), <link rel="canonical"> and the charset. Every value is
   plain text: entities are decoded and tags are never interpreted, so nothing from the fetched page can run. */
(() => {
  'use strict';
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•', euro: '€', pound: '£', yen: '¥', times: '×' };

  function decodeEntities(text) {
    return String(text).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
      if (code[0] === '#') {
        const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      }
      return NAMED[code.toLowerCase()] ?? m;
    });
  }
  const clean = (text, max = 400) => {
    const t = decodeEntities(String(text || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
    return t.length > max ? `${t.slice(0, max - 1)}…` : t;
  };

  /** Attributes of one tag, e.g. '<meta property="og:title" content="X">' → { property: 'og:title', content: 'X' }. */
  function attrs(tag) {
    const out = {};
    const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    const body = tag.replace(/^<\s*[a-zA-Z]+/, '').replace(/\/?>$/, '');
    let m;
    while ((m = re.exec(body))) out[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? '';
    return out;
  }

  /** Charset from a Content-Type header or the first bytes of the document. */
  function charsetOf(contentType, headText) {
    const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType || '')?.[1];
    if (fromHeader) return fromHeader.toLowerCase();
    const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(headText || '')?.[1];
    return (fromMeta || 'utf-8').toLowerCase();
  }

  function parseHtmlMeta(html, baseUrl) {
    // Only the head matters; also strip scripts, styles and comments so their text is never matched.
    const head = String(html).slice(0, 600000)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[\s\S]*?<\/script\s*>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style\s*>/gi, ' ');
    const meta = {};
    for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
      const a = attrs(m[0]);
      const key = (a.property || a.name || a.itemprop || '').toLowerCase();
      if (key && a.content !== undefined && !(key in meta)) meta[key] = a.content;
    }
    let canonical = '';
    for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
      const a = attrs(m[0]);
      if ((a.rel || '').toLowerCase().split(/\s+/).includes('canonical') && a.href) { canonical = a.href; break; }
    }
    const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(head)?.[1] || '';
    const resolve = (u) => { try { return u ? new URL(decodeEntities(u).trim(), baseUrl).href : ''; } catch { return ''; } };
    let description = meta['og:description'] || meta.description || meta['twitter:description'] || '';
    if (!description) {
      // Fallback: the first paragraph with some real text.
      for (const p of head.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)) {
        const t = clean(p[1], 300);
        if (t.length >= 40) { description = t; break; }
      }
    }
    return {
      title: clean(meta['og:title'] || meta['twitter:title'] || titleTag, 200),
      pageTitle: clean(titleTag, 200),
      description: clean(description, 300),
      siteName: clean(meta['og:site_name'] || '', 80),
      image: resolve(meta['og:image'] || meta['og:image:url'] || meta['twitter:image'] || meta['twitter:image:src'] || ''),
      canonical: resolve(canonical),
    };
  }

  (typeof self !== 'undefined' ? self : globalThis).LinkMeta = { parseHtmlMeta, charsetOf, decodeEntities };
})();
