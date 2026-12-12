/* Website Change Monitor: text extraction, normalisation and hashing, shared by the offscreen parser, the page
   script and the popup. Works on a live document or a DOMParser document. No chrome.* calls. Defines self.Monitor. */
(function (root) {
  'use strict';

  const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|IFRAME|OBJECT|EMBED|CANVAS|HEAD|LINK|META)$/;
  const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|BR|DD|DIV|DL|DT|FIELDSET|FIGCAPTION|FIGURE|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|TBODY|THEAD|TR|TD|TH|UL|BODY)$/;

  /** Collapse spaces inside lines, drop empty lines. */
  function normalize(text) {
    return String(text || '').replace(/\r/g, '').split('\n')
      .map((l) => l.replace(/[\s ​]+/g, ' ').trim()).filter(Boolean).join('\n');
  }

  /** Visible-ish text of a node, one line per block element (no layout needed). wholePage also skips navigation. */
  function textOf(node, { wholePage = false } = {}) {
    const out = [];
    const walk = (n) => {
      if (n.nodeType === 3) { out.push(n.nodeValue); return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName.toUpperCase();
      if (SKIP.test(tag) || n.hidden || n.getAttribute('aria-hidden') === 'true') return;
      if (wholePage && (tag === 'NAV' || n.getAttribute('role') === 'navigation')) return;
      const block = BLOCK.test(tag);
      if (block) out.push('\n');
      for (const c of n.childNodes) walk(c);
      if (block) out.push('\n');
    };
    walk(node);
    return normalize(out.join(''));
  }

  /** Text that is watched: the selector's element, or the whole body without scripts, styles and navigation. */
  function watchedText(doc, selector) {
    if (selector) {
      let el = null;
      try { el = doc.querySelector(selector); } catch { return { ok: false, reason: 'invalid-selector', text: '' }; }
      if (!el) return { ok: false, reason: 'not-found', text: '' };
      return { ok: true, text: textOf(el) };
    }
    if (!doc.body) return { ok: false, reason: 'no-body', text: '' };
    return { ok: true, text: textOf(doc.body, { wholePage: true }) };
  }

  /** FNV-1a 32-bit hash as hex (enough to notice a change; the texts themselves are compared for the diff). */
  function hash(text) {
    let h = 0x811c9dc5;
    const s = String(text);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, '0');
  }

  const MAX_TEXT = 200000;
  /** Keep the last `max` changes, each with the old and new text (capped). */
  function addChange(history, change, max = 10) {
    const list = [...(history || []), { ...change, old: String(change.old).slice(0, MAX_TEXT), new: String(change.new).slice(0, MAX_TEXT) }];
    while (list.length > max) list.shift();
    return list;
  }

  const INTERVALS = { 15: '15 minutes', 60: '1 hour', 360: '6 hours', 1440: '24 hours' };

  root.Monitor = { normalize, textOf, watchedText, hash, addChange, INTERVALS, MAX_TEXT };
})(typeof self !== 'undefined' ? self : globalThis);
