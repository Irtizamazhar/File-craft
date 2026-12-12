/* Editgoo Dark Mode – content script.
   Engine: a CSS filter on <html> (invert + hue-rotate keeps hues, brightness/contrast from the popup), with photos,
   videos, canvases, frames and background images inverted back so they keep their real colours.
   Elements in Chrome's top layer (modal dialogs, popovers, fullscreen) are not covered by the root filter, so they get
   the same filter themselves. Pages that are already dark are left alone unless the user turned this site on.
   Runs at document_start where the user allowed automatic dark mode (no white flash), or when the popup injects it.
   Reads only its own settings from chrome.storage.local; never reads or sends page content. */
(() => {
  'use strict';
  if (window.__egDarkMode) return;

  const host = location.hostname || location.protocol.replace(':', '');
  const STYLE_ID = 'editgoo-dark-mode';
  const BG_ATTR = 'data-eg-dark-bg';
  const KEYS = { brightness: 100, contrast: 100, sites: {}, allSites: false };
  // Media that must keep its real colours (inverted back). Children of an inverted-back element are skipped.
  const MEDIA = `img:not([src*=".svg" i]), video, canvas, iframe, embed, object, svg image, [style*="background-image" i], [${BG_ATTR}]`;
  const MEDIA_PARENTS = `[style*="background-image" i], [${BG_ATTR}], video, iframe, embed, object`;
  const TOP_LAYER = 'dialog:modal, :popover-open, :fullscreen';

  let settings = { ...KEYS };
  let active = false;
  let skippedDark = false;
  let styleEl = null;
  let scanObserver = null;
  let scanTimer = 0;
  const scanQueue = new Set();

  const filter = () => `invert(0.9) hue-rotate(180deg) brightness(${settings.brightness / 100}) contrast(${settings.contrast / 100})`;
  function css() {
    const f = filter();
    return [
      `html{filter:${f}!important}`,
      // A transparent page shows the (unfiltered) white canvas: give <html> a background so it is inverted too.
      ':where(html){background-color:#fff}',
      `:is(${MEDIA}):not(:is(${MEDIA_PARENTS}) *){filter:invert(1) hue-rotate(180deg)!important}`,
      `:is(${TOP_LAYER}){filter:${f}!important}`,
      `:is(video, img, canvas, iframe, embed, object):fullscreen{filter:none!important}`,
      'html[data-eg-dark-fallback]{background-color:#fff!important}',
    ].join('\n');
  }

  // ---------------------------------------------------------------- colours
  function parseColor(value) {
    const m = String(value).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    const [r, g, b] = parts;
    const a = parts.length > 3 ? parts[3] : 1;
    return a < 0.5 ? null : { r, g, b };
  }
  const luminance = ({ r, g, b }) => {
    const ch = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };
  const bgOf = (el) => (el ? parseColor(getComputedStyle(el).backgroundColor) : null);

  /** True when the page itself already uses a dark background. */
  function looksDark() {
    const body = document.body;
    // Our own :where(html) white only applies when the site sets no colour, so it never makes a page look dark.
    const color = bgOf(body) || bgOf(document.documentElement);
    if (color && luminance(color) < 0.18) return true;
    // Single-page apps often paint a full-size wrapper instead of <body>.
    if (body && window.innerWidth) {
      let el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      while (el && el !== body && el !== document.documentElement) {
        const c = bgOf(el);
        if (c) {
          const r = el.getBoundingClientRect();
          return luminance(c) < 0.18 && r.width >= window.innerWidth * 0.8 && r.height >= window.innerHeight * 0.5;
        }
        el = el.parentElement;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- background images set by CSS classes
  function scan(roots) {
    const found = [];
    for (const root of roots) {
      if (!root.isConnected || root.nodeType !== 1) continue;
      const list = [root, ...root.getElementsByTagName('*')];
      for (let i = 0; i < list.length && found.length < 4000; i++) {
        const el = list[i];
        if (el.hasAttribute(BG_ATTR) || el === styleEl) continue;
        const bg = getComputedStyle(el).backgroundImage;
        if (!bg || bg === 'none' || !bg.includes('url(')) continue;
        // Small sprites and icons stay inverted with the page (dark icons would disappear on a dark page).
        if (el.offsetWidth >= 48 && el.offsetHeight >= 48 && el !== document.body && el !== document.documentElement) found.push(el);
      }
    }
    for (const el of found) el.setAttribute(BG_ATTR, '');
  }
  function startScan() {
    if (!document.body) return;
    scan([document.body]);
    if (scanObserver) return;
    scanObserver = new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) scanQueue.add(n);
      if (scanQueue.size && !scanTimer) {
        scanTimer = setTimeout(() => { scanTimer = 0; const roots = [...scanQueue]; scanQueue.clear(); if (active) scan(roots); }, 400);
      }
    });
    scanObserver.observe(document.body, { childList: true, subtree: true });
  }
  function stopScan() {
    scanObserver?.disconnect();
    scanObserver = null;
    clearTimeout(scanTimer);
    scanTimer = 0;
    scanQueue.clear();
    for (const el of document.querySelectorAll(`[${BG_ATTR}]`)) el.removeAttribute(BG_ATTR);
  }

  // ---------------------------------------------------------------- on / off
  function enable() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ID;
    }
    styleEl.textContent = css();
    if (!styleEl.isConnected) (document.head || document.documentElement).append(styleEl);
    active = true;
    fixTransparentRoot();
    if (document.readyState !== 'loading') startScan();
  }
  function disable() {
    styleEl?.remove();
    document.documentElement.removeAttribute('data-eg-dark-fallback');
    active = false;
    stopScan();
  }
  /** Pages that force html{background:transparent} would show the white canvas: add a stronger fallback. */
  function fixTransparentRoot() {
    const root = document.documentElement;
    if (!active || !document.body || root.hasAttribute('data-eg-dark-fallback')) return;
    if (!bgOf(root)) root.setAttribute('data-eg-dark-fallback', '');
  }

  function wanted() {
    const state = settings.sites?.[host];
    return { want: state === 'on' || (state !== 'off' && settings.allSites === true), forced: state === 'on' };
  }
  function decide() {
    const { want, forced } = wanted();
    if (!want) { skippedDark = false; disable(); return status(); }
    if (!forced && document.body && looksDark()) { skippedDark = true; disable(); return status(); }
    skippedDark = false;
    enable();
    return status();
  }

  function status() {
    return { active, skippedDark, state: settings.sites?.[host] || null, host };
  }
  async function refresh() {
    settings = { ...KEYS, ...(await chrome.storage.local.get(KEYS)) };
    return decide();
  }

  window.__egDarkMode = { status, refresh };

  // Registered at document_start for sites with automatic dark mode: apply at once to avoid a white flash, then
  // correct it when the saved settings arrive (and before the first paint if the page turns out to be dark).
  if (document.readyState === 'loading') {
    enable();
    requestAnimationFrame(() => { if (active || skippedDark) decide(); });
    document.addEventListener('DOMContentLoaded', () => { if (active || skippedDark) decide(); if (active) startScan(); }, { once: true });
    window.addEventListener('load', () => { if (active) { decide(); fixTransparentRoot(); } }, { once: true });
  }
  refresh().catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let relevant = false;
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (key in KEYS) { settings[key] = newValue === undefined ? KEYS[key] : newValue; relevant = true; }
    }
    if (!relevant) return;
    const onlyLevels = Object.keys(changes).every((k) => k === 'brightness' || k === 'contrast');
    if (onlyLevels && active) styleEl.textContent = css(); // live slider updates without re-checking the page
    else decide();
  });
})();
