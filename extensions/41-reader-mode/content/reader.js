/* Editgoo Reader Mode – reading view drawn in a shadow root over the page. Injected with lib/Readability.js when the
   user clicks the toolbar icon. The page itself is not changed (only scrolling is paused while the view is open).
   Article HTML from Readability is sanitised before display: no scripts, frames, forms, event handlers or
   javascript: links. Nothing leaves the page; preferences are stored in chrome.storage.local. */
(() => {
  'use strict';
  if (globalThis.__egReader) return;

  const HOST_ID = 'eg-reader-root';
  const WPM = 230;
  const DEFAULTS = { font: 'serif', size: 19, lineHeight: 1.7, width: 'medium', theme: 'light' };
  const FONTS = {
    serif: "Georgia,'Iowan Old Style','Palatino Linotype','Times New Roman',serif",
    sans: "Inter,'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif",
    mono: "ui-monospace,'Cascadia Mono',Consolas,'SF Mono',Menlo,monospace",
    system: "system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans',sans-serif",
  };
  const WIDTHS = { narrow: '580px', medium: '700px', wide: '880px' };
  const DROP_SEL = 'script, style, link, meta, base, iframe, frame, frameset, object, embed, applet, form, input, button, select, textarea, option, noscript, template, dialog, portal, audio[autoplay], video[autoplay]';
  const AD_SEL = 'ins.adsbygoogle, [data-ad-client], [data-ad-slot], [data-ad-unit], [id^="div-gpt-ad"], [id^="google_ads"], [aria-label="Advertisement" i]';
  const AD_TOKEN = /^(ads?|adv|adverts?|advertisement|advertising|adsense|adslot|adunit|adsbygoogle|sponsor(ed|s)?|promoted|outbrain|taboola)$|^(ads?|advert|advertisement|sponsor(ed)?)[-_]|[-_](ads?|advert|advertisement|sponsored)$|cookie[-_]?(banner|notice|consent)/i;
  const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction', 'poster', 'background', 'cite', 'data', 'longdesc', 'lowsrc', 'dynsrc', 'ping']);

  let host = null;
  let root = null;
  let prefs = { ...DEFAULTS };
  let saved = null; // page state to restore on close

  // ---------------------------------------------------------------- article
  /** Remove everything that could run code or submit data from Readability's HTML. Returns a DOM fragment. */
  function sanitize(html) {
    const doc = new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, 'text/html');
    for (const node of doc.querySelectorAll(DROP_SEL)) node.remove();
    for (const el of doc.body.querySelectorAll('*')) {
      for (const attr of [...el.attributes]) {
        const name = attr.name.toLowerCase();
        const value = attr.value.replace(/[\u0000- \u007f-\u009f]/g, '').toLowerCase();
        const badUrl = /^(javascript|vbscript|livescript):|^data:(text\/html|application|image\/svg)/.test(value);
        if (name.startsWith('on') || name === 'style' || name === 'srcdoc' || name === 'class' || name === 'id') el.removeAttribute(attr.name);
        else if (URL_ATTRS.has(name) && badUrl) el.removeAttribute(attr.name);
        else if (name === 'srcset' && /javascript:|vbscript:/.test(value)) el.removeAttribute(attr.name);
      }
      if (el.tagName === 'A' && el.hasAttribute('href')) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
      if (el.tagName === 'IMG') { el.setAttribute('loading', 'lazy'); el.removeAttribute('width'); el.removeAttribute('height'); }
    }
    const frag = document.createDocumentFragment();
    for (const node of [...doc.body.childNodes]) frag.append(document.importNode(node, true));
    return frag;
  }

  /**
   * When one <article> clearly holds the story (60% or more of the paragraph text), give Readability only that
   * element, so "latest posts", comments and similar blocks next to it are not pulled in.
   */
  function focusMainArticle(doc) {
    const textOf = (el) => [...el.querySelectorAll('p')].reduce((n, p) => n + p.textContent.trim().length, 0);
    const total = textOf(doc.body);
    if (total < 200) return;
    let best = null;
    let bestLen = 0;
    for (const el of doc.body.querySelectorAll('article, [itemprop="articleBody"], [role="article"]')) {
      const n = textOf(el);
      if (n > bestLen) { best = el; bestLen = n; }
    }
    if (best && bestLen >= total * 0.6) doc.body.replaceChildren(best);
  }

  function parseArticle() {
    let article = null;
    try {
      const clone = document.cloneNode(true);
      // Ad slots and cookie banners first (Readability drops class names, so they cannot be spotted later).
      for (const el of clone.querySelectorAll(AD_SEL)) el.remove();
      for (const el of clone.querySelectorAll('[class], [id]')) {
        if ([...el.classList, el.id].some((t) => t && AD_TOKEN.test(t))) el.remove();
      }
      focusMainArticle(clone);
      article = new Readability(clone, { charThreshold: 300 }).parse();
    } catch (err) {
      console.warn('Editgoo Reader Mode: could not read this page.', err?.message || err);
    }
    if (!article || !article.content || (article.textContent || '').trim().length < 140) return null;
    return article;
  }

  const countWords = (text) => (String(text).match(/\S+/g) || []).length;
  const readingMinutes = (words) => Math.max(1, Math.round(words / WPM));

  // ---------------------------------------------------------------- UI
  const CSS = `
    :host{all:initial}
    .reader{position:fixed;inset:0;z-index:2147483647;overflow:auto;background:var(--bg);color:var(--fg);
      font:15px/1.5 Inter,'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased;outline:none}
    .light{--bg:#ffffff;--fg:#1d2333;--muted:#5d6577;--link:#c8283c;--bar:#ffffff;--line:#e8dfe5;--ctl:#ffffff;--ctl-line:#d6cbd2;--quote:#f04457;--code:#f6f3f5}
    .sepia{--bg:#f4ecd8;--fg:#4a3a28;--muted:#7a6a55;--link:#a2402c;--bar:#efe3c6;--line:#e0d2b2;--ctl:#f8f1e1;--ctl-line:#d8c7a4;--quote:#c0794a;--code:#ebe0c6}
    .dark{--bg:#15171c;--fg:#dfe2e8;--muted:#9aa1ae;--link:#ff8d9a;--bar:#1c1f26;--line:#2c313b;--ctl:#232731;--ctl-line:#3a404c;--quote:#f04457;--code:#20242c}
    .bar{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 16px;background:var(--bar);
      border-bottom:1px solid var(--line);color:var(--fg)}
    .brand{display:flex;align-items:center;gap:9px;margin-right:auto;padding:3px 8px 3px 4px;border-radius:9px}
    .dark .brand{background:#fff;color:#11182e}
    .brand img{height:20px;width:auto;display:block}
    .brand .sep{width:1px;height:16px;background:#d6cbd2}
    .brand b{font-size:12.5px;font-weight:750;white-space:nowrap}
    select,button{font:600 12px/1.2 Inter,'Segoe UI',system-ui,sans-serif;color:var(--fg);background:var(--ctl);border:1px solid var(--ctl-line);
      border-radius:8px;min-height:30px;padding:4px 9px;cursor:pointer}
    button:hover,select:hover{border-color:var(--fg)}
    :focus-visible{outline:3px solid #fc9ea7;outline-offset:2px}
    .group{display:inline-flex;align-items:center;gap:2px;border:1px solid var(--ctl-line);border-radius:8px;padding:2px;background:var(--ctl)}
    .group button{border:0;min-height:24px;padding:3px 8px;background:transparent}
    .group span{min-width:40px;text-align:center;font-size:11.5px;color:var(--muted)}
    .theme{width:28px;min-height:28px;padding:0;border-radius:50%;font-weight:800}
    .theme[data-theme=light]{background:#fff;color:#1d2333;border-color:#d6cbd2}
    .theme[data-theme=sepia]{background:#f4ecd8;color:#4a3a28;border-color:#d8c7a4}
    .theme[data-theme=dark]{background:#15171c;color:#dfe2e8;border-color:#3a404c}
    .theme[aria-pressed=true]{box-shadow:0 0 0 2px var(--bg),0 0 0 4px #f04457}
    .close{display:inline-grid;place-items:center;padding:4px 7px}
    .close svg{width:16px;height:16px}
    .view{box-sizing:border-box;width:100%;max-width:var(--width);margin:0 auto;padding:36px 24px 96px;font-family:var(--font);font-size:var(--size);line-height:var(--lh)}
    .meta{font:600 12.5px/1.4 Inter,'Segoe UI',system-ui,sans-serif;color:var(--muted);display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
    h1.title{font-size:1.9em;line-height:1.2;margin:0 0 10px;letter-spacing:-.01em}
    .byline{color:var(--muted);font-size:.85em;margin:0 0 26px}
    .content{overflow-wrap:break-word}
    .content h1,.content h2,.content h3,.content h4{line-height:1.3;margin:1.6em 0 .5em}
    .content h1{font-size:1.5em}.content h2{font-size:1.35em}.content h3{font-size:1.15em}.content h4{font-size:1em}
    .content p,.content ul,.content ol,.content figure,.content table,.content pre,.content blockquote{margin:0 0 1.1em}
    .content img,.content video,.content picture{max-width:100%;height:auto;border-radius:6px}
    .content figure{margin-left:0;margin-right:0}
    .content figcaption{font-size:.8em;color:var(--muted);margin-top:6px}
    .content a{color:var(--link)}
    .content blockquote{border-left:3px solid var(--quote);padding:2px 0 2px 16px;margin-left:0;color:var(--muted)}
    .content pre,.content code{font-family:ui-monospace,'Cascadia Mono',Consolas,monospace;font-size:.85em;background:var(--code);border-radius:6px}
    .content pre{padding:12px 14px;overflow:auto}
    .content code{padding:1px 4px}
    .content pre code{padding:0;background:none}
    .content table{border-collapse:collapse;width:100%;font-size:.9em}
    .content td,.content th{border:1px solid var(--line);padding:6px 8px;text-align:start}
    .content hr{border:0;border-top:1px solid var(--line);margin:2em 0}
    .toast{position:fixed;top:16px;right:16px;z-index:2147483647;max-width:340px;background:#11182e;color:#fff;border-radius:12px;
      padding:12px 14px;font:600 13px/1.45 Inter,'Segoe UI',system-ui,sans-serif;box-shadow:0 14px 34px rgba(17,24,46,.3);display:flex;gap:10px}
    .toast i{width:8px;height:8px;border-radius:50%;background:#f04457;flex:none;margin-top:6px}
    .toast small{display:block;font-weight:500;color:#c9cdd8;margin-top:2px}
    @media (max-width:640px){.brand b{display:none}.view{padding:24px 16px 80px}}`;

  const CLOSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

  function applyPrefs() {
    if (!root) return;
    const reader = root.querySelector('.reader');
    reader.classList.remove('light', 'sepia', 'dark');
    reader.classList.add(prefs.theme);
    const article = root.querySelector('.view');
    article.style.setProperty('--font', FONTS[prefs.font] || FONTS.serif);
    article.style.setProperty('--size', `${prefs.size}px`);
    article.style.setProperty('--lh', String(prefs.lineHeight));
    article.style.setProperty('--width', WIDTHS[prefs.width] || WIDTHS.medium);
    root.getElementById('font').value = prefs.font;
    root.getElementById('line').value = String(prefs.lineHeight);
    root.getElementById('width').value = prefs.width;
    root.getElementById('size').textContent = `${prefs.size}px`;
    root.getElementById('smaller').disabled = prefs.size <= 14;
    root.getElementById('bigger').disabled = prefs.size >= 30;
    for (const btn of root.querySelectorAll('[data-theme]')) btn.setAttribute('aria-pressed', String(btn.dataset.theme === prefs.theme));
  }

  function setPref(key, value) {
    prefs = { ...prefs, [key]: value };
    applyPrefs();
    chrome.storage.local.set({ readerPrefs: prefs }).catch(() => {});
  }

  function onKey(event) {
    if (event.key === 'Escape' && host) { event.preventDefault(); event.stopPropagation(); close(); }
  }

  function open(article) {
    const words = countWords(article.textContent);
    const minutes = readingMinutes(words);
    const site = article.siteName || location.hostname || '';
    host = document.createElement('div');
    host.id = HOST_ID;
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <div class="reader light" tabindex="-1" role="dialog" aria-modal="true" aria-label="Reader Mode">
        <div class="bar" role="toolbar" aria-label="Reading options">
          <div class="brand"><img alt="Editgoo" src="${chrome.runtime.getURL('ui/editgoo-logo.png')}"><span class="sep"></span><b>Reader Mode</b></div>
          <select id="font" aria-label="Font" title="Font">
            <option value="serif">Serif</option><option value="sans">Sans-serif</option><option value="mono">Monospace</option><option value="system">System</option>
          </select>
          <div class="group" role="group" aria-label="Text size">
            <button type="button" id="smaller" aria-label="Smaller text" title="Smaller text">A−</button><span id="size"></span><button type="button" id="bigger" aria-label="Bigger text" title="Bigger text">A+</button>
          </div>
          <select id="line" aria-label="Line spacing" title="Line spacing">
            <option value="1.4">Compact lines</option><option value="1.6">Normal lines</option><option value="1.7">Comfortable lines</option><option value="1.9">Relaxed lines</option><option value="2.1">Loose lines</option>
          </select>
          <select id="width" aria-label="Text width" title="Text width">
            <option value="narrow">Narrow</option><option value="medium">Medium</option><option value="wide">Wide</option>
          </select>
          <button type="button" class="theme" data-theme="light" aria-label="Light theme" title="Light">A</button>
          <button type="button" class="theme" data-theme="sepia" aria-label="Sepia theme" title="Sepia">A</button>
          <button type="button" class="theme" data-theme="dark" aria-label="Dark theme" title="Dark">A</button>
          <button type="button" class="close" id="close" aria-label="Close Reader Mode (Esc)" title="Close (Esc)">${CLOSE_SVG}</button>
        </div>
        <article class="view">
          <div class="meta"><span id="site"></span><span aria-hidden="true">·</span><span id="time"></span></div>
          <h1 class="title" id="title"></h1>
          <p class="byline" id="byline"></p>
          <div class="content" id="content"></div>
        </article>
      </div>`;
    root.getElementById('site').textContent = site;
    root.getElementById('time').textContent = `${minutes} min read · ${words.toLocaleString()} words`;
    const content = root.getElementById('content');
    if (article.dir) content.setAttribute('dir', article.dir);
    if (article.lang) content.setAttribute('lang', article.lang);
    content.append(sanitize(article.content));
    // Avoid showing the title and author twice when the article starts with its own heading or byline.
    const norm = (t) => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
    let title = article.title || document.title;
    const heading = content.querySelector('h1, h2');
    if (heading && content.textContent.indexOf(heading.textContent) < 300) {
      const ht = norm(heading.textContent);
      const tt = norm(title);
      if (ht && tt && (ht.includes(tt) || tt.includes(ht))) { title = heading.textContent.replace(/\s+/g, ' ').trim(); heading.remove(); }
    }
    root.getElementById('title').textContent = title;
    const byline = root.getElementById('byline');
    if (article.byline && !norm(content.textContent.slice(0, 600)).includes(norm(article.byline))) byline.textContent = article.byline;
    else byline.remove();

    root.getElementById('font').addEventListener('change', (e) => setPref('font', e.target.value));
    root.getElementById('line').addEventListener('change', (e) => setPref('lineHeight', Number(e.target.value)));
    root.getElementById('width').addEventListener('change', (e) => setPref('width', e.target.value));
    root.getElementById('smaller').addEventListener('click', () => setPref('size', Math.max(14, prefs.size - 1)));
    root.getElementById('bigger').addEventListener('click', () => setPref('size', Math.min(30, prefs.size + 1)));
    for (const btn of root.querySelectorAll('[data-theme]')) btn.addEventListener('click', () => setPref('theme', btn.dataset.theme));
    root.getElementById('close').addEventListener('click', close);

    // Pause page scrolling while the view is open; restore the exact style afterwards.
    const html = document.documentElement;
    saved = { style: html.getAttribute('style'), x: scrollX, y: scrollY, focus: document.activeElement };
    html.style.setProperty('overflow', 'hidden', 'important');
    html.append(host);
    applyPrefs();
    document.addEventListener('keydown', onKey, true);
    root.querySelector('.reader').focus({ preventScroll: true });
    return { status: 'open', title: root.getElementById('title').textContent, words, minutes };
  }

  function close() {
    if (!host) return { status: 'closed' };
    document.removeEventListener('keydown', onKey, true);
    host.remove();
    host = null;
    root = null;
    const html = document.documentElement;
    if (saved) {
      if (saved.style === null) html.removeAttribute('style'); else html.setAttribute('style', saved.style);
      window.scrollTo(saved.x, saved.y);
      if (saved.focus && typeof saved.focus.focus === 'function') saved.focus.focus({ preventScroll: true });
      saved = null;
    }
    return { status: 'closed' };
  }

  function toast(title, detail) {
    document.getElementById(`${HOST_ID}-toast`)?.remove();
    const box = document.createElement('div');
    box.id = `${HOST_ID}-toast`;
    const shadow = box.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${CSS}</style><div class="toast" role="status"><i></i><div><span id="t"></span><small id="d"></small></div></div>`;
    shadow.getElementById('t').textContent = title;
    shadow.getElementById('d').textContent = detail;
    document.documentElement.append(box);
    setTimeout(() => box.remove(), 5000);
  }

  async function toggle() {
    if (host) return close();
    const stored = await chrome.storage.local.get('readerPrefs').catch(() => ({}));
    prefs = { ...DEFAULTS, ...(stored.readerPrefs || {}) };
    const article = parseArticle();
    if (!article) {
      toast('Reader Mode could not find an article on this page.', 'It works best on news stories, blog posts and other long text.');
      return { status: 'no-article' };
    }
    return open(article);
  }

  globalThis.__egReader = { toggle, close, sanitize, countWords, readingMinutes };
})();
