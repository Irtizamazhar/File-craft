/* Editgoo Page Customizer – content script.
   Applies text size, line height, letter/word spacing, content width and font family through ONE <style> element.
   Text size: every text element gets a data-egpc-fs attribute with its ORIGINAL computed font size, and one CSS rule
   per distinct size scales it with a CSS variable. Nested text (a <p> inside an <li>) therefore never compounds, and
   moving the slider only changes one variable.
   Loaded by the popup (activeTab) or registered by the background for sites the user allowed (automatic apply).
   It reads only this site's saved settings from chrome.storage.local. It does not read or send page text. */
(() => {
  'use strict';
  if (window.__egPageCustomizer) return;

  const TEXT = 'p, li, td, th, dd, dt, blockquote, figcaption, label, h1, h2, h3, h4, h5, h6';
  const BODY_TEXT = 'p, li, td, th, dd, dt, blockquote, figcaption, label';
  const SKIP_INSIDE = 'pre, code, kbd, samp, svg, math';
  // Inline/structural elements that also get the chosen font, except icons and code.
  const FONT_TARGETS = `${TEXT}, a, span, strong, em, b, u, small, cite, q, abbr, time, div, article, section, main, header, footer, nav, aside, input, textarea, select, button`;
  const NO_FONT = 'pre, code, kbd, samp, tt, var, svg, math, [class*="icon" i], [class*="glyph" i], [class*="symbol" i], [class^="fa"], [class*=" fa"], [aria-hidden="true"]';
  const FONTS = {
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    serif: 'Georgia, Cambria, "Times New Roman", Times, serif',
    mono: 'ui-monospace, "Cascadia Mono", Consolas, "SF Mono", Menlo, monospace',
    georgia: 'Georgia, serif',
    verdana: 'Verdana, Geneva, sans-serif',
    segoe: '"Segoe UI", system-ui, sans-serif',
    arial: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
  };
  const DEFAULTS = Object.freeze({ scale: 100, lineHeight: 0, letterSpacing: 0, wordSpacing: 0, width: 0, font: 'default' });
  const SIZE_ATTR = 'data-egpc-fs';
  const CONTENT_ATTR = 'data-egpc-content';
  const host = location.hostname || location.protocol.replace(':', '');
  const KEY = `site:${host}`;

  let settings = null; // applied settings or null
  let styleEl = null;
  let varRule = null; // the :root{--egpc-scale} rule, for quick changes
  const sizes = new Set(); // distinct original sizes (px) that have a rule
  let observer = null;
  const pending = new Set();
  let flushTimer = 0;

  const num = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  function normalize(s = {}) {
    return {
      scale: Math.round(num(s.scale, 50, 200, 100)),
      lineHeight: num(s.lineHeight, 0, 3, 0),
      letterSpacing: num(s.letterSpacing, 0, 0.3, 0),
      wordSpacing: num(s.wordSpacing, 0, 1, 0),
      width: Math.round(num(s.width, 0, 3000, 0)),
      font: Object.hasOwn(FONTS, s.font) ? s.font : 'default',
    };
  }
  const isDefault = (s) => Object.keys(DEFAULTS).every((k) => s[k] === DEFAULTS[k]);

  function ensureStyle() {
    if (styleEl?.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.id = 'editgoo-page-customizer';
    (document.head || document.documentElement).append(styleEl);
  }

  function buildCss(s) {
    const rules = [`:root{--egpc-scale:${s.scale / 100}}`];
    if (s.scale !== 100) {
      for (const px of sizes) rules.push(`:root [${SIZE_ATTR}="${px}"][${SIZE_ATTR}]{font-size:calc(${px}px * var(--egpc-scale))!important}`);
    }
    if (s.lineHeight) rules.push(`:root :is(${BODY_TEXT}){line-height:${s.lineHeight}!important}`);
    if (s.letterSpacing) rules.push(`:root :is(${TEXT}){letter-spacing:${s.letterSpacing}em!important}`);
    if (s.wordSpacing) rules.push(`:root :is(${TEXT}){word-spacing:${s.wordSpacing}em!important}`);
    if (s.width) rules.push(`:root [${CONTENT_ATTR}][${CONTENT_ATTR}]{max-width:${s.width}px!important;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box!important}`);
    if (s.font !== 'default') {
      rules.push(`:root body, :root :is(${FONT_TARGETS}):not(${NO_FONT}):not(:is(${NO_FONT}) *){font-family:${FONTS[s.font]}!important}`);
    }
    return rules.join('\n');
  }

  function writeCss() {
    ensureStyle();
    styleEl.textContent = buildCss(settings);
    varRule = styleEl.sheet?.cssRules?.[0] || null;
  }

  /** Records the original font size of text elements that do not have one yet. */
  function measure(elements) {
    const list = elements.filter((el) => !el.hasAttribute(SIZE_ATTR) && !el.closest(SKIP_INSIDE));
    if (!list.length) return false;
    // Measure with scaling switched off so em-based children of already scaled elements report their real size.
    const scaled = varRule && settings && settings.scale !== 100;
    if (scaled) varRule.style.setProperty('--egpc-scale', '1');
    const values = list.map((el) => parseFloat(getComputedStyle(el).fontSize));
    if (scaled) varRule.style.setProperty('--egpc-scale', String(settings.scale / 100));
    let added = false;
    list.forEach((el, i) => {
      const px = Math.round(values[i] * 10) / 10;
      if (!(px > 0)) return;
      el.setAttribute(SIZE_ATTR, String(px));
      if (!sizes.has(px)) { sizes.add(px); added = true; }
    });
    return added;
  }

  function pickContent() {
    const main = document.querySelector('main, [role="main"]');
    if (main) return main;
    let best = null;
    let bestArea = 0;
    for (const article of document.querySelectorAll('article')) {
      const r = article.getBoundingClientRect();
      if (r.width * r.height > bestArea) { best = article; bestArea = r.width * r.height; }
    }
    return best || document.body;
  }

  function markContent() {
    if (!settings?.width || !document.body) return;
    const current = document.querySelector(`[${CONTENT_ATTR}]`);
    const target = pickContent();
    if (current === target) return;
    current?.removeAttribute(CONTENT_ATTR);
    target?.setAttribute(CONTENT_ATTR, '');
  }

  function flush() {
    flushTimer = 0;
    if (!settings) { pending.clear(); return; }
    const found = [];
    for (const node of pending) {
      if (!node.isConnected) continue;
      if (node.matches(TEXT)) found.push(node);
      found.push(...node.querySelectorAll(TEXT));
    }
    pending.clear();
    let changed = false;
    if (settings.scale !== 100) changed = measure(found);
    if (settings.width) markContent();
    if (changed) writeCss();
  }

  function observe() {
    if (observer) return;
    observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) if (node.nodeType === 1 && node !== styleEl) pending.add(node);
      }
      if (pending.size && !flushTimer) flushTimer = setTimeout(flush, 150);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  function apply(next) {
    const s = normalize(next);
    if (isDefault(s)) { reset(); return status(); }
    settings = s;
    if (!styleEl?.isConnected) writeCss();
    if (s.scale !== 100) measure(Array.from(document.querySelectorAll(TEXT)));
    markContent();
    writeCss();
    observe();
    return status();
  }

  function reset() {
    settings = null;
    observer?.disconnect();
    observer = null;
    clearTimeout(flushTimer);
    flushTimer = 0;
    pending.clear();
    styleEl?.remove();
    styleEl = null;
    varRule = null;
    for (const el of document.querySelectorAll(`[${SIZE_ATTR}], [${CONTENT_ATTR}]`)) {
      el.removeAttribute(SIZE_ATTR);
      el.removeAttribute(CONTENT_ATTR);
    }
    sizes.clear();
    return status();
  }

  function status() {
    return { applied: !!settings, settings: settings ? { ...settings } : null, host };
  }

  window.__egPageCustomizer = { apply, reset, status };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { if (settings) { apply(settings); } }, { once: true });
  }

  // Saved settings for this site (auto-apply on revisit) and live updates from the popup or other tabs.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !(KEY in changes)) return;
    const value = changes[KEY].newValue;
    if (value) apply(value); else reset();
  });
  chrome.storage.local.get(KEY).then((data) => {
    if (data[KEY] && !settings) apply(data[KEY]);
  }).catch(() => {});
})();
