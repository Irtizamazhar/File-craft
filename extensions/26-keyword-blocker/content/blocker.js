/* Editgoo Keyword Blocker – content script.
   Finds your keywords in the page text (case-insensitive, whole words by default) and hides – or blurs, with a click
   to show – the nearest "post" container (article, list item, card, tweet...). A MutationObserver handles infinite
   feeds. Matching happens only inside this page; no text is stored or sent anywhere. The script reads only its own
   settings from chrome.storage.local and reports the hidden count to the toolbar badge. */
(() => {
  'use strict';
  if (window.__egKeywordBlocker) return;

  const host = location.hostname || location.protocol.replace(':', '');
  const KEYS = { enabled: true, keywords: [], sites: {}, mode: 'hide', wholeWord: true };
  const ATTR = 'data-eg-kb';
  const TAB_ATTR = 'data-eg-kb-tab';
  const CONTAINERS = 'article, [role="article"], li, [data-testid*="tweet"], .post, .story, .card, .entry, .item';
  const SKIP = 'script, style, noscript, template, textarea, input, select, option, head, title, [contenteditable=""], [contenteditable="true"], [role="textbox"]';
  const NEVER_HIDE = new Set(['HTML', 'BODY', 'MAIN', 'HEAD']);

  let settings = { ...KEYS };
  let regex = null;
  let siteSelector = '';
  let styleEl = null;
  let observer = null;
  let timer = 0;
  const queue = new Set();
  let lastCount = -1;

  // ---------------------------------------------------------------- settings -> matcher
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  function compile() {
    const site = settings.sites?.[host] || {};
    const words = [...(settings.keywords || []), ...(site.keywords || [])].map((w) => String(w).trim()).filter(Boolean);
    siteSelector = '';
    if (site.selector) {
      try { document.querySelector(site.selector); siteSelector = site.selector; } catch { siteSelector = ''; }
    }
    if (!settings.enabled || site.disabled || !words.length) { regex = null; return; }
    const body = [...new Set(words.map((w) => w.toLowerCase()))].sort((a, b) => b.length - a.length).map(escape).join('|');
    regex = settings.wholeWord ? new RegExp(`(?<![\\p{L}\\p{N}_])(?:${body})(?![\\p{L}\\p{N}_])`, 'iu') : new RegExp(`(?:${body})`, 'iu');
  }

  // ---------------------------------------------------------------- styles
  const CSS = `
[${ATTR}="hidden"]{display:none!important}
[${ATTR}="blur"]{position:relative!important;cursor:pointer!important;min-height:44px!important;color:transparent!important;text-shadow:0 0 9px rgba(0,0,0,.55)!important}
[${ATTR}="blur"]>*{filter:blur(9px)!important;pointer-events:none!important;user-select:none!important}
[${ATTR}="blur"]::before{content:"Hidden by Keyword Blocker \\00B7  Click to show";position:absolute;z-index:3;top:50%;left:50%;
  transform:translate(-50%,-50%);background:#11182e;color:#fff;font:600 12px/1.2 "Segoe UI",system-ui,sans-serif;padding:7px 11px;
  border-radius:8px;white-space:nowrap;box-shadow:0 4px 14px rgba(17,24,46,.25);pointer-events:none;filter:none!important;text-shadow:none!important}
[${ATTR}="blur"]:focus-visible{outline:3px solid #fc9ea7!important;outline-offset:2px!important}`;
  function ensureStyle() {
    if (styleEl?.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.id = 'editgoo-keyword-blocker';
    styleEl.textContent = CSS;
    (document.head || document.documentElement).append(styleEl);
  }

  // ---------------------------------------------------------------- finding containers
  const editable = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  function blockAncestor(el) {
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      if (NEVER_HIDE.has(node.tagName) || node.matches('[role="main"]')) return null;
      const display = getComputedStyle(node).display;
      if (display === 'inline' || display === 'contents') continue;
      const h = node.offsetHeight;
      if (h >= 40) return h > window.innerHeight * 2 ? null : node;
    }
    return null;
  }
  function findContainer(el) {
    let c = null;
    if (siteSelector) c = el.closest(siteSelector);
    if (!c) c = el.closest(CONTAINERS);
    if (!c) c = blockAncestor(el);
    if (!c || NEVER_HIDE.has(c.tagName) || c.id === 'editgoo-keyword-blocker') return null;
    if (editable(document.activeElement) && c.contains(document.activeElement)) return null; // never hide what you type in
    return c;
  }

  function mark(container) {
    if (container.hasAttribute(ATTR)) return false;
    const mode = settings.mode === 'blur' ? 'blur' : 'hidden';
    container.setAttribute(ATTR, mode);
    if (mode === 'blur') {
      if (!container.hasAttribute('tabindex')) { container.setAttribute('tabindex', '0'); container.setAttribute(TAB_ATTR, ''); }
      container.setAttribute('aria-label', 'Hidden by Keyword Blocker. Press Enter to show.');
    }
    return true;
  }
  function reveal(container) {
    container.setAttribute(ATTR, 'shown');
    container.removeAttribute('aria-label');
    if (container.hasAttribute(TAB_ATTR)) { container.removeAttribute('tabindex'); container.removeAttribute(TAB_ATTR); }
    report();
  }
  function unmarkAll() {
    for (const el of document.querySelectorAll(`[${ATTR}]`)) {
      if (el.getAttribute(ATTR) === 'blur') el.removeAttribute('aria-label');
      el.removeAttribute(ATTR);
      if (el.hasAttribute(TAB_ATTR)) { el.removeAttribute('tabindex'); el.removeAttribute(TAB_ATTR); }
    }
  }

  // ---------------------------------------------------------------- scanning
  function scan(root) {
    if (!regex || !root) return;
    const start = root.nodeType === 3 ? root.parentElement : root;
    if (!start || !start.isConnected || start.closest?.(`${SKIP}, [${ATTR}]`)) return;
    // 1. Text nodes that contain a keyword -> nearest container.
    const walker = document.createTreeWalker(start, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.data.length > 1 && regex.test(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const hits = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) hits.push(n.parentElement);
    for (const el of hits) {
      if (!el || el.closest(`${SKIP}, [${ATTR}]`)) continue;
      const c = findContainer(el);
      if (c) mark(c);
    }
    // 2. Keywords split across tags ("cryp<b>to</b>") inside small containers without nested containers.
    const sel = siteSelector ? `${siteSelector}, ${CONTAINERS}` : CONTAINERS;
    const candidates = start.matches?.(sel) ? [start, ...start.querySelectorAll(sel)] : start.querySelectorAll(sel);
    for (const c of candidates) {
      if (c.hasAttribute(ATTR) || c.querySelector(sel) || NEVER_HIDE.has(c.tagName)) continue;
      if (c.closest(`[${ATTR}]`)) continue;
      const text = c.textContent;
      if (text.length < 4000 && regex.test(text)) { if (!(editable(document.activeElement) && c.contains(document.activeElement))) mark(c); }
    }
  }

  function flush() {
    timer = 0;
    const roots = [...queue];
    queue.clear();
    if (!regex) return;
    for (const r of roots) scan(r);
    report();
  }
  function observe() {
    if (observer) return;
    observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') queue.add(r.target.parentElement);
        else for (const n of r.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) queue.add(n);
      }
      if (queue.size && !timer) timer = setTimeout(flush, document.readyState === 'loading' ? 40 : 200);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }
  function stop() {
    observer?.disconnect();
    observer = null;
    clearTimeout(timer);
    timer = 0;
    queue.clear();
  }

  function count() { return document.querySelectorAll(`[${ATTR}="hidden"], [${ATTR}="blur"]`).length; }
  function report() {
    const n = count();
    if (n === lastCount) return;
    lastCount = n;
    chrome.runtime.sendMessage({ type: 'kb-count', count: n }).catch(() => {});
  }

  function run() {
    compile();
    unmarkAll();
    if (!regex) { stop(); styleEl?.remove(); report(); return status(); }
    ensureStyle();
    if (document.body) scan(document.body);
    observe();
    report();
    return status();
  }

  function status() { return { active: !!regex, count: count(), host }; }
  async function refresh() {
    settings = { ...KEYS, ...(await chrome.storage.local.get(KEYS)) };
    return run();
  }

  // Blur mode: a click (or Enter / Space) on a blurred post shows it.
  document.addEventListener('click', (e) => {
    const c = e.target instanceof Element ? e.target.closest(`[${ATTR}="blur"]`) : null;
    if (!c) return;
    e.preventDefault();
    e.stopPropagation();
    reveal(c);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const c = e.target instanceof Element && e.target.matches(`[${ATTR}="blur"]`) ? e.target : null;
    if (!c) return;
    e.preventDefault();
    reveal(c);
  }, true);

  window.__egKeywordBlocker = { status, refresh };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { if (regex) { scan(document.body); report(); } }, { once: true });
  refresh().catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !Object.keys(changes).some((k) => k in KEYS)) return;
    refresh().catch(() => {});
  });
})();
