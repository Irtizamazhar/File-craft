/* Editgoo Page Zoom – image hover zoom (content script).
   Hovering an image (or a link to an image) shows a large preview near the cursor: the linked full-size image,
   the largest srcset candidate, or the image at its natural size. Small icons without a bigger version are skipped.
   The preview lives in a shadow root and never catches the mouse (pointer-events: none). */
(() => {
  'use strict';
  if (window.__egHoverZoom) return;
  window.__egHoverZoom = true;

  const DEFAULTS = { enabled: true, modifier: 'none', delay: 300, minSize: 48 };
  let cfg = { ...DEFAULTS };
  const readCfg = (settings) => { cfg = { ...DEFAULTS, ...(settings?.hover || {}) }; };
  chrome.storage.local.get('settings').then(({ settings }) => readCfg(settings)).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) {
      readCfg(changes.settings.newValue);
      if (!cfg.enabled) hide();
    }
  });

  const IMAGE_URL = /\.(jpe?g|png|gif|webp|avif|bmp|svg)([?#]|$)/i;
  let host, box, img, caption;
  let pending = null;   // { el, url } under the mouse, waiting for the delay or the modifier key
  let shown = null;     // { el, url } currently previewed
  let timer = 0;
  let mouseX = 0, mouseY = 0;

  function ensureUi() {
    if (host?.isConnected) return;
    host = document.createElement('div');
    host.id = 'editgoo-hover-zoom';
    host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>
      .box{position:fixed;top:0;left:0;display:flex;flex-direction:column;gap:4px;padding:6px;background:#fff;border-radius:10px;
        box-shadow:0 14px 40px rgba(17,24,46,.35);border:1px solid #e8dfe5;pointer-events:none;max-width:calc(100vw - 16px)}
      .box[hidden]{display:none}
      img{display:block;max-width:80vw;max-height:80vh;object-fit:contain;border-radius:6px;background:#f6f3f5;min-width:40px;min-height:40px}
      .cap{font:600 11px/1.3 system-ui,'Segoe UI',sans-serif;color:#586074;text-align:center}
    </style><div class="box" hidden><img alt=""><div class="cap"></div></div>`;
    box = shadow.querySelector('.box');
    img = shadow.querySelector('img');
    caption = shadow.querySelector('.cap');
    img.addEventListener('load', () => {
      if (!shown) return;
      caption.textContent = `${img.naturalWidth} × ${img.naturalHeight}`;
      place();
    });
    img.addEventListener('error', () => hide());
    document.documentElement.append(host);
  }

  /** Largest candidate of a srcset ("a.jpg 480w, b.jpg 1080w" or "a.jpg 1x, b.jpg 2x"). */
  function largestFromSrcset(srcset) {
    let best = null;
    let bestScore = 0;
    for (const part of String(srcset).split(/,\s+/)) {
      const [url, desc = '1x'] = part.trim().split(/\s+/);
      const score = parseFloat(desc) || 1;
      if (url && score > bestScore) { best = url; bestScore = score; }
    }
    try { return best ? new URL(best, document.baseURI).href : null; } catch { return null; }
  }

  const okUrl = (url) => /^(https?:|data:image\/|blob:)/i.test(url || '');

  /** What to preview for the element under the mouse, or null. */
  function candidate(target) {
    if (!(target instanceof Element) || (host && host.contains(target))) return null;
    const link = target.closest('a[href]');
    const linkUrl = link && okUrl(link.href) && IMAGE_URL.test(new URL(link.href, document.baseURI).pathname) ? link.href : null;
    if (target.tagName === 'IMG') {
      const rect = target.getBoundingClientRect();
      const srcsetUrl = target.srcset ? largestFromSrcset(target.srcset) : null;
      const url = linkUrl || srcsetUrl || target.currentSrc || target.src;
      if (!okUrl(url)) return null;
      const natW = target.naturalWidth || 0;
      const natH = target.naturalHeight || 0;
      const biggerVersion = !!linkUrl || (srcsetUrl && srcsetUrl !== target.currentSrc);
      const shownSmaller = natW > rect.width * 1.15 || natH > rect.height * 1.15;
      if (!biggerVersion && !shownSmaller) return null;                         // nothing larger to show
      if (!biggerVersion && Math.max(natW, natH) < cfg.minSize) return null;    // tiny icon
      if (Math.max(rect.width, rect.height) < 8) return null;                   // tracking pixels, hidden images
      return { el: target, url };
    }
    if (linkUrl) return { el: link, url: linkUrl };
    return null;
  }

  const modifierHeld = (e) => cfg.modifier === 'none'
    || (cfg.modifier === 'shift' && e.shiftKey) || (cfg.modifier === 'alt' && e.altKey) || (cfg.modifier === 'ctrl' && e.ctrlKey);
  const isModifierKey = (key) => ({ shift: 'Shift', alt: 'Alt', ctrl: 'Control' })[cfg.modifier] === key;

  function show(item) {
    clearTimeout(timer);
    ensureUi();
    shown = item;
    caption.textContent = 'Loading…';
    // Room on the wider side of the cursor.
    const room = Math.max(mouseX, innerWidth - mouseX) - 36;
    img.style.maxWidth = `${Math.max(120, Math.min(room, innerWidth - 32))}px`;
    img.style.maxHeight = `${innerHeight - 50}px`;
    if (img.getAttribute('src') !== item.url) img.src = item.url;
    box.hidden = false;
    place();
  }

  function hide() {
    clearTimeout(timer);
    pending = null;
    shown = null;
    if (box) box.hidden = true;
  }

  function place() {
    if (!shown || !box) return;
    const gap = 18;
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    let x = mouseX > innerWidth / 2 ? mouseX - gap - w : mouseX + gap;
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    const y = Math.max(8, Math.min(mouseY - h / 2, innerHeight - h - 8));
    box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  document.addEventListener('mouseover', (e) => {
    if (!cfg.enabled) return;
    mouseX = e.clientX;
    mouseY = e.clientY;
    const item = candidate(e.target);
    if (!item) {
      if (shown && !shown.el.contains(e.target)) hide();
      return;
    }
    if (shown?.el === item.el || pending?.el === item.el) return;
    hide();
    pending = item;
    if (modifierHeld(e)) timer = setTimeout(() => pending && show(pending), Math.max(0, Number(cfg.delay) || 0));
  }, true);

  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (shown) place();
  }, { capture: true, passive: true });

  document.addEventListener('mouseout', (e) => {
    const item = shown || pending;
    if (item && (!e.relatedTarget || !item.el.contains(e.relatedTarget))) hide();
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
    else if (pending && !shown && isModifierKey(e.key)) show(pending);
  }, true);
  document.addEventListener('keyup', (e) => {
    if (shown && isModifierKey(e.key)) { const keep = shown; hide(); pending = keep; }
  }, true);
  window.addEventListener('scroll', () => { if (shown) hide(); }, { capture: true, passive: true });
  window.addEventListener('blur', hide);
})();
