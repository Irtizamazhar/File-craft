/* Editgoo Clean Print – in-page toolbar, injected when the user clicks the toolbar icon (activeTab).
   Nothing is removed from the DOM: elements are hidden with an inline `display:none !important` and every change
   is recorded, so Undo and Exit put the page back exactly as it was. Nothing leaves the page. */
(() => {
  'use strict';
  if (globalThis.__egCleanPrint) return;

  const HOST_ID = 'eg-clean-print-root';
  const STYLE_ID = 'eg-clean-print-style';
  const HIDDEN_ATTR = 'data-eg-cp-hidden';
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'BASE', 'TITLE']);
  const CLUTTER_SEL = 'nav, aside, form, iframe, embed, object, dialog, button, input, select, textarea, [role="navigation"], [role="banner"], [role="contentinfo"], [role="complementary"], [role="search"], [role="dialog"], [role="alertdialog"], [aria-modal="true"]';
  const PAGE_FRAME_SEL = 'header, footer, nav, aside, [role="banner"], [role="navigation"], [role="contentinfo"], [role="complementary"]';
  const AD_SEL = 'ins.adsbygoogle, [data-ad-client], [data-ad-slot], [data-ad-unit], [id^="div-gpt-ad"], [id^="google_ads"], [class*="adsbygoogle"]';
  const AD_TOKEN = /^(ads?|adv|adverts?|advertisement|advertising|adsense|adslot|adunit|adbox|adbanner|dfp|sponsor(ed|s)?|promoted|outbrain|taboola)$|^(ads?|adv|advert|advertisement|sponsor(ed)?)[-_]|[-_](ads?|advert|advertisement|sponsored)$/i;
  const COOKIE_TOKEN = /cookie|consent|gdpr|onetrust|truste|cmp[-_]|cc[-_]banner|privacy[-_]banner/i;
  const EXTRA_TOKEN = /(^|[-_])(share|sharing|social|related|recommend(ed|ations)?|comments?|disqus|newsletter|subscribe|signup|paywall|breadcrumbs?|toolbar|popup|modal)([-_]|$)/i;

  let host = null;
  let root = null;
  let ui = {};
  const batches = []; // undo stack: { kind, items: [{ el, value, priority, hadStyle }] }
  let deleteMode = false;
  let hoverTarget = null;
  let scale = 1;
  const fontRecords = new Map();
  const originalStyle = new Map(); // element -> its style attribute before we touched it (exact restore on exit)
  let originalHtmlClass = null;

  function touch(el) { if (!originalStyle.has(el)) originalStyle.set(el, el.getAttribute('style')); }

  // ---------------------------------------------------------------- hide / restore
  function hide(el, items) {
    if (!el || el.nodeType !== 1 || el === document.body || el === document.documentElement || el === host) return;
    if (SKIP_TAGS.has(el.tagName) || el.hasAttribute(HIDDEN_ATTR)) return;
    touch(el);
    items.push({ el, value: el.style.getPropertyValue('display'), priority: el.style.getPropertyPriority('display'), hadStyle: el.hasAttribute('style') });
    el.style.setProperty('display', 'none', 'important');
    el.setAttribute(HIDDEN_ATTR, '');
  }

  function restore(items) {
    for (let i = items.length - 1; i >= 0; i--) {
      const { el, value, priority, hadStyle } = items[i];
      if (value) el.style.setProperty('display', value, priority);
      else el.style.removeProperty('display');
      if (!hadStyle && !el.getAttribute('style')) el.removeAttribute('style');
      el.removeAttribute(HIDDEN_ATTR);
    }
  }

  function pushBatch(kind, items) {
    if (items.length) batches.push({ kind, items });
    updateUi();
    return items.length;
  }

  const visible = (el) => el.getClientRects().length > 0;
  const tokens = (el) => [...el.classList, el.id].filter(Boolean);
  const isAd = (el) => el.matches(AD_SEL) || tokens(el).some((t) => AD_TOKEN.test(t)) || /^(advertisement|sponsored|ad)$/i.test(el.getAttribute('aria-label') || '');
  const isCookieBanner = (el) => tokens(el).some((t) => COOKIE_TOKEN.test(t));
  const textLen = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().length;

  // ---------------------------------------------------------------- auto clean
  function paragraphText(el) {
    let n = 0;
    for (const p of el.querySelectorAll('p, pre')) if (visible(p)) n += textLen(p);
    return n;
  }

  /** The element that holds the main article, or null for pages without one (lists, apps). */
  function findMain() {
    const body = document.body;
    const total = paragraphText(body);
    if (total < 250) return null;
    const candidates = new Set(body.querySelectorAll('article, main, [role="main"], [itemprop="articleBody"], .post-content, .entry-content, .article-body, .article-content, .post-body, .story-body, #article, #content, #main, .content, .post, .entry'));
    // Readability-like fallback: the element whose direct paragraphs hold the most text.
    const byParent = new Map();
    for (const p of body.querySelectorAll('p')) if (p.parentElement) byParent.set(p.parentElement, (byParent.get(p.parentElement) || 0) + textLen(p));
    let topParent = null;
    for (const [el, n] of byParent) if (!topParent || n > byParent.get(topParent)) topParent = el;
    if (topParent) candidates.add(topParent);

    const scored = [...candidates].filter((el) => el !== body && visible(el)).map((el) => ({ el, n: paragraphText(el) }));
    scored.sort((a, b) => b.n - a.n);
    if (!scored.length || scored[0].n < total * 0.5) return null;
    const best = scored[0];
    // Prefer the innermost candidate that still holds most of the article text (article inside main, etc.).
    let chosen = best;
    for (const c of scored) if (c.n >= best.n * 0.7 && chosen.el.contains(c.el) && c.el !== chosen.el) chosen = c;
    // Keep the page title with the article when the chosen block starts below it.
    const h1 = [...body.querySelectorAll('h1')].find(visible);
    if (h1 && !chosen.el.contains(h1)) {
      for (let el = chosen.el.parentElement; el && el !== body; el = el.parentElement) {
        if (paragraphText(el) > chosen.n * 1.3) break;
        if (el.contains(h1)) { chosen = { el, n: paragraphText(el) }; break; }
      }
    }
    return chosen.el;
  }

  function autoClean() {
    const items = [];
    const main = findMain();
    const keep = (el) => main && (el === main || el.contains(main));
    if (main) {
      // Hide everything around the article, level by level up to <body>.
      for (let el = main; el && el !== document.body; el = el.parentElement) {
        for (const sib of el.parentElement ? el.parentElement.children : []) if (sib !== el) hide(sib, items);
      }
      const mainText = Math.max(1, paragraphText(main));
      for (const el of main.querySelectorAll(CLUTTER_SEL)) hide(el, items);
      for (const el of main.querySelectorAll('*')) {
        if (el.hasAttribute(HIDDEN_ATTR) || !el.isConnected) continue;
        if (isAd(el) || isCookieBanner(el)) { hide(el, items); continue; }
        if (el.matches('footer') || tokens(el).some((t) => EXTRA_TOKEN.test(t))) {
          // Share bars, related links, comments: only when they are a small part of the article.
          if (!el.querySelector('h1') && paragraphText(el) < mainText * 0.25) hide(el, items);
        }
      }
    } else {
      for (const el of document.body.querySelectorAll(`${PAGE_FRAME_SEL}, ${CLUTTER_SEL}`)) hide(el, items);
      for (const el of document.body.querySelectorAll('*')) if (isAd(el) || isCookieBanner(el)) hide(el, items);
    }
    // Fixed and sticky bars (cookie notices, floating headers, chat buttons).
    for (const el of document.body.querySelectorAll('*')) {
      if (el.hasAttribute(HIDDEN_ATTR) || keep(el)) continue;
      const pos = getComputedStyle(el).position;
      if (pos === 'fixed' || pos === 'sticky') hide(el, items);
    }
    document.documentElement.classList.add('eg-cp-cleaned');
    const n = pushBatch('auto', items);
    status(n ? `Auto clean hid ${n} element${n === 1 ? '' : 's'}. Use Undo to bring them back.` : 'Nothing to clean on this page.');
    return n;
  }

  // ---------------------------------------------------------------- images
  function imagesBatch() { return batches.find((b) => b.kind === 'images'); }

  function toggleImages() {
    const existing = imagesBatch();
    if (existing) {
      restore(existing.items);
      batches.splice(batches.indexOf(existing), 1);
      status('Images are back.');
      updateUi();
      return false;
    }
    const items = [];
    for (const el of document.body.querySelectorAll('img, picture, video, canvas, svg, figure, [role="img"]')) {
      if (el.closest(`#${HOST_ID}`)) continue;
      if (el.tagName.toLowerCase() === 'svg') {
        const r = el.getBoundingClientRect();
        if (r.width < 48 && r.height < 48) continue; // keep small icons inside text
        if (el.parentElement && el.parentElement.closest('svg')) continue;
      }
      if (el.tagName === 'FIGURE' && !el.querySelector('img, picture, video, canvas, svg')) continue;
      hide(el, items);
    }
    pushBatch('images', items);
    status(items.length ? `Hid ${items.length} image${items.length === 1 ? '' : 's'}.` : 'No images found.');
    return true;
  }

  // ---------------------------------------------------------------- text size
  function setScale(next) {
    scale = Math.round(Math.min(2, Math.max(0.6, next)) * 10) / 10;
    if (!fontRecords.size) {
      // Remember each text element's own size once, then scale from those values.
      for (const el of document.body.querySelectorAll('*')) {
        if (SKIP_TAGS.has(el.tagName) || el.closest(`#${HOST_ID}`)) continue;
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
        const cs = getComputedStyle(el);
        touch(el);
        fontRecords.set(el, {
          fs: el.style.getPropertyValue('font-size'), fsPrio: el.style.getPropertyPriority('font-size'),
          lh: el.style.getPropertyValue('line-height'), lhPrio: el.style.getPropertyPriority('line-height'),
          hadStyle: el.hasAttribute('style'), basePx: parseFloat(cs.fontSize) || 16,
          baseLh: cs.lineHeight === 'normal' ? null : parseFloat(cs.lineHeight),
        });
      }
    }
    for (const [el, r] of fontRecords) {
      if (scale === 1) { resetFont(el, r); continue; }
      el.style.setProperty('font-size', `${(r.basePx * scale).toFixed(2)}px`, 'important');
      if (r.baseLh) el.style.setProperty('line-height', `${(r.baseLh * scale).toFixed(2)}px`, 'important');
    }
    if (scale === 1) fontRecords.clear();
    updateUi();
    return scale;
  }

  function resetFont(el, r) {
    if (r.fs) el.style.setProperty('font-size', r.fs, r.fsPrio); else el.style.removeProperty('font-size');
    if (r.lh) el.style.setProperty('line-height', r.lh, r.lhPrio); else el.style.removeProperty('line-height');
    if (!r.hadStyle && !el.getAttribute('style')) el.removeAttribute('style');
  }

  // ---------------------------------------------------------------- click to delete
  function pickTarget(event) {
    const el = event.composedPath ? event.composedPath()[0] : event.target;
    if (!el || el.nodeType !== 1 || el === host || el.getRootNode() === root || el === document.documentElement || el === document.body) return null;
    return el;
  }

  function onPointerMove(event) {
    const el = pickTarget(event);
    hoverTarget = el;
    if (!el) { ui.box.hidden = true; return; }
    const r = el.getBoundingClientRect();
    Object.assign(ui.box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    ui.boxLabel.textContent = el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (el.classList.length ? `.${[...el.classList].slice(0, 2).join('.')}` : '');
    ui.box.hidden = false;
  }

  function swallow(event) {
    if (!pickTarget(event)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function onClickDelete(event) {
    const el = pickTarget(event);
    if (!el) return;
    swallow(event);
    deleteElement(el);
  }

  function deleteElement(el) {
    const items = [];
    hide(el, items);
    ui.box.hidden = true;
    pushBatch('click', items);
    status('Element hidden. Click more parts to remove them, or press Esc to stop.');
    return items.length;
  }

  function onKey(event) {
    if (event.key === 'Escape' && deleteMode) { event.preventDefault(); setDeleteMode(false); }
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && batches.length && deleteMode) { event.preventDefault(); undo(); }
  }

  function setDeleteMode(on) {
    deleteMode = on;
    const method = on ? 'addEventListener' : 'removeEventListener';
    document[method]('mousemove', onPointerMove, true);
    document[method]('click', onClickDelete, true);
    for (const type of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'auxclick', 'dblclick', 'contextmenu']) document[method](type, swallow, true);
    document.documentElement.classList.toggle('eg-cp-deleting', on);
    if (!on) { ui.box.hidden = true; hoverTarget = null; }
    status(on ? 'Click any part of the page to remove it. Press Esc when you are done.' : 'Click to delete is off.');
    updateUi();
  }

  // ---------------------------------------------------------------- undo / print / exit
  function undo() {
    const batch = batches.pop();
    if (!batch) return false;
    restore(batch.items);
    if (batch.kind === 'auto' && !batches.some((b) => b.kind === 'auto')) document.documentElement.classList.remove('eg-cp-cleaned');
    status('Undone.');
    updateUi();
    return true;
  }

  function print() {
    if (deleteMode) setDeleteMode(false);
    status('In the print dialog, choose “Save as PDF” as the destination to make a PDF.');
    setTimeout(() => window.print(), 60);
  }

  function exit() {
    if (deleteMode) setDeleteMode(false);
    while (batches.length) restore(batches.pop().items);
    if (fontRecords.size) { for (const [el, r] of fontRecords) resetFont(el, r); fontRecords.clear(); }
    scale = 1;
    for (const [el, attr] of originalStyle) { if (attr === null) el.removeAttribute('style'); else el.setAttribute('style', attr); }
    originalStyle.clear();
    document.removeEventListener('keydown', onKey, true);
    document.documentElement.classList.remove('eg-cp-active', 'eg-cp-cleaned', 'eg-cp-deleting');
    if (originalHtmlClass === null) document.documentElement.removeAttribute('class'); else document.documentElement.setAttribute('class', originalHtmlClass);
    document.getElementById(STYLE_ID)?.remove();
    host?.remove();
    host = null;
    return { active: false };
  }

  // ---------------------------------------------------------------- toolbar UI
  const ICONS = {
    wand: '<path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72"/><path d="m14 7 3 3"/><path d="M5 6v4"/><path d="M19 14v4"/><path d="M10 2v2"/><path d="M7 8H3"/><path d="M21 16h-4"/><path d="M11 3H9"/>',
    pointer: '<path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
    imageOff: '<line x1="2" x2="22" y1="2" y2="22"/><path d="M10.41 10.41a2 2 0 1 1-2.83-2.83"/><line x1="13.5" x2="6" y1="13.5" y2="21"/><line x1="18" x2="21" y1="12" y2="15"/><path d="M3.59 3.59A2 2 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59"/><path d="M21 15V5a2 2 0 0 0-2-2H9"/>',
    printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  };
  const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  const CSS = `
    :host{all:initial}
    .bar{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;flex-direction:column;gap:6px;
      width:max-content;max-width:calc(100vw - 24px);background:#fff;border:1px solid #e8dfe5;border-radius:14px;padding:8px 10px;
      box-shadow:0 14px 34px rgba(52,34,61,.18);font:600 12.5px/1.3 Inter,'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif;color:#11182e}
    .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .brand{display:flex;align-items:center;gap:8px;padding-right:4px}
    .brand img{height:20px;width:auto;display:block}
    .sep{width:1px;height:18px;background:#d6cbd2}
    .name{font-weight:750;font-size:12.5px;white-space:nowrap}
    button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:5px 10px;border-radius:8px;
      border:1px solid #d6cbd2;background:#fff;color:#11182e;font:700 12px/1.2 Inter,'Segoe UI',system-ui,sans-serif;cursor:pointer;white-space:nowrap}
    button:hover{border-color:#11182e}
    button:focus-visible{outline:3px solid #fc9ea7;outline-offset:2px}
    button:disabled{opacity:.45;cursor:not-allowed}
    button[aria-pressed=true]{background:#fde3e6;border-color:#f04457;color:#d52e43}
    button.primary{background:#f04457;border-color:#f04457;color:#fff}
    button.primary:hover{background:#d52e43;border-color:#d52e43}
    button.icon{padding:5px 7px}
    svg{width:15px;height:15px;flex:none}
    .size{display:inline-flex;align-items:center;gap:2px;border:1px solid #d6cbd2;border-radius:8px;padding:2px}
    .size button{border:0;min-height:24px;padding:3px 7px}
    .size span{min-width:38px;text-align:center;font-size:11.5px;color:#586074}
    .status{font-weight:500;font-size:11.5px;color:#586074;padding:0 2px}
    .box{position:fixed;z-index:2147483646;pointer-events:none;border:2px solid #f04457;background:rgba(240,68,87,.12);border-radius:3px;box-sizing:border-box}
    .box span{position:absolute;left:-2px;top:-20px;background:#f04457;color:#fff;font:700 10.5px/1 ui-monospace,Consolas,monospace;padding:4px 6px;border-radius:4px 4px 0 0;white-space:nowrap}
    [hidden]{display:none!important}`;

  function buildUi() {
    originalHtmlClass = document.documentElement.getAttribute('class');
    host = document.createElement('div');
    host.id = HOST_ID;
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <div class="bar" role="toolbar" aria-label="Clean Print">
        <div class="row">
          <div class="brand"><img alt="Editgoo" src="${chrome.runtime.getURL('ui/editgoo-logo.png')}"><span class="sep"></span><span class="name">Clean Print</span></div>
          <button id="auto" type="button" title="Hide menus, ads, sidebars, footers and pop-ups">${svg('wand')}Auto clean</button>
          <button id="delete" type="button" aria-pressed="false" title="Click parts of the page to remove them">${svg('pointer')}Click to delete</button>
          <button id="undo" type="button" disabled>${svg('undo')}Undo</button>
          <button id="images" type="button" aria-pressed="false">${svg('imageOff')}Remove images</button>
          <div class="size" role="group" aria-label="Text size">
            <button id="smaller" type="button" aria-label="Smaller text" title="Smaller text">A−</button>
            <span id="scale">100%</span>
            <button id="bigger" type="button" aria-label="Bigger text" title="Bigger text">A+</button>
          </div>
          <button id="print" class="primary" type="button">${svg('printer')}Print / Save as PDF</button>
          <button id="exit" class="icon" type="button" aria-label="Exit Clean Print and restore the page" title="Exit and restore the page">${svg('x')}</button>
        </div>
        <div class="status" id="status" aria-live="polite">Tip: in the print dialog choose “Save as PDF” to make a PDF.</div>
      </div>
      <div class="box" id="box" hidden><span id="box-label"></span></div>`;
    ui = Object.fromEntries(['auto', 'delete', 'undo', 'images', 'smaller', 'bigger', 'scale', 'print', 'exit', 'status', 'box'].map((id) => [id, root.getElementById(id)]));
    ui.boxLabel = root.getElementById('box-label');
    ui.auto.addEventListener('click', autoClean);
    ui.delete.addEventListener('click', () => setDeleteMode(!deleteMode));
    ui.undo.addEventListener('click', undo);
    ui.images.addEventListener('click', toggleImages);
    ui.smaller.addEventListener('click', () => setScale(scale - 0.1));
    ui.bigger.addEventListener('click', () => setScale(scale + 0.1));
    ui.print.addEventListener('click', print);
    ui.exit.addEventListener('click', exit);
    document.documentElement.append(host);

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      @media print{#${HOST_ID}{display:none!important}
        html.eg-cp-cleaned,html.eg-cp-cleaned body{height:auto!important;overflow:visible!important}}
      html.eg-cp-deleting,html.eg-cp-deleting *{cursor:crosshair!important}`;
    (document.head || document.documentElement).append(style);
    document.documentElement.classList.add('eg-cp-active');
    document.addEventListener('keydown', onKey, true);
  }

  function status(text) { if (ui.status) ui.status.textContent = text; }

  function updateUi() {
    if (!host) return;
    ui.undo.disabled = !batches.length;
    ui.delete.setAttribute('aria-pressed', String(deleteMode));
    const imagesOff = !!imagesBatch();
    ui.images.setAttribute('aria-pressed', String(imagesOff));
    ui.images.lastChild.textContent = imagesOff ? 'Show images' : 'Remove images';
    ui.scale.textContent = `${Math.round(scale * 100)}%`;
    ui.smaller.disabled = scale <= 0.6;
    ui.bigger.disabled = scale >= 2;
  }

  function toggle() {
    if (host && host.isConnected) return exit();
    buildUi();
    updateUi();
    return { active: true };
  }

  globalThis.__egCleanPrint = { toggle, autoClean, undo, exit, toggleImages, setScale, setDeleteMode, deleteElement, findMain, print };
})();
