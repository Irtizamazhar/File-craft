/* Web Highlighter page script. Runs on a page only after you use the extension there (toolbar icon, right-click
   item, shortcut) or, if you allowed it, automatically on the sites you chose. Highlights are <mark class="eg-hl">
   elements around the selected text; they are saved per page address as a text quote (the text + 32 characters
   before and after) and found again by text search when you come back. Defines window.__egHL. */
(() => {
  'use strict';
  if (window.__egHL) { window.__egHL.restore(); return; }

  const COLORS = ['yellow', 'green', 'blue', 'pink', 'purple'];
  const SWATCH = { yellow: '#ffe94d', green: '#8fd694', blue: '#7cc0f7', pink: '#f7a1c0', purple: '#cfa1e0' };
  const NAMES = { yellow: 'Yellow', green: 'Green', blue: 'Blue', pink: 'Pink', purple: 'Purple' };
  const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_ga|ref_src)$/i;
  const SKIP = 'script,style,noscript,textarea,template,select,option,#editgoo-hl-host';
  const CTX = 32;
  const HOST_ID = 'editgoo-hl-host';

  const normUrl = (href) => {
    const u = new URL(href);
    u.hash = '';
    for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
    return u.origin + u.pathname + (u.searchParams.toString() ? `?${u.searchParams}` : '');
  };

  let pageKey = normUrl(location.href);
  let items = []; // [{ id, color, note, quote: { exact, prefix, suffix }, created }]
  const found = new Set();
  let settings = { palette: true, lastColor: 'yellow' };
  let lastWritten = '[]';

  // ---------------------------------------------------------------- text index and anchoring
  function buildIndex() {
    const nodes = [];
    let text = '';
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && !n.parentElement.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) { nodes.push({ node: n, start: text.length }); text += n.data; }
    return { nodes, text };
  }

  function rangeOffsets(range, idx) {
    let s = -1, e = -1;
    for (const { node, start } of idx.nodes) {
      if (!range.intersectsNode(node)) continue;
      const a = node === range.startContainer ? range.startOffset : 0;
      const b = node === range.endContainer ? range.endOffset : node.data.length;
      if (s < 0) s = start + a;
      e = start + b;
    }
    return s < 0 || e <= s ? null : { s, e };
  }

  const commonPrefix = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
  const commonSuffix = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++; return i; };

  function normalizeSpace(text) {
    const map = new Int32Array(text.length + 1);
    let norm = '';
    let space = false;
    for (let i = 0; i < text.length; i++) {
      const ws = /\s/.test(text[i]);
      if (ws && space) continue;
      space = ws;
      map[norm.length] = i;
      norm += ws ? ' ' : text[i];
    }
    return { norm, map };
  }

  /** Finds the quote: exact text first (best prefix/suffix match wins), then ignoring whitespace differences. */
  function locate(q, idx) {
    if (!q?.exact) return null;
    const text = idx.text;
    let best = null;
    for (let i = text.indexOf(q.exact); i !== -1; i = text.indexOf(q.exact, i + 1)) {
      const sc = commonSuffix(text.slice(Math.max(0, i - q.prefix.length), i), q.prefix) + commonPrefix(text.slice(i + q.exact.length, i + q.exact.length + q.suffix.length), q.suffix);
      if (!best || sc > best.sc) best = { s: i, e: i + q.exact.length, sc };
    }
    if (best) return best;
    const { norm, map } = normalizeSpace(text);
    const ne = q.exact.replace(/\s+/g, ' ').trim();
    if (!ne) return null;
    const np = q.prefix.replace(/\s+/g, ' ');
    const ns = q.suffix.replace(/\s+/g, ' ');
    for (let i = norm.indexOf(ne); i !== -1; i = norm.indexOf(ne, i + 1)) {
      const sc = commonSuffix(norm.slice(Math.max(0, i - np.length), i), np) + commonPrefix(norm.slice(i + ne.length, i + ne.length + ns.length), ns);
      if (!best || sc > best.sc) best = { s: map[i], e: map[i + ne.length - 1] + 1, sc };
    }
    return best;
  }

  /** Wraps text offsets [s, e) in <mark> elements (one per text node; whitespace-only pieces are skipped). */
  function wrap(s, e, idx, item) {
    let count = 0;
    for (const { node, start } of idx.nodes) {
      const end = start + node.data.length;
      if (end <= s || start >= e) continue;
      const a = Math.max(s, start) - start;
      const b = Math.min(e, end) - start;
      let target = node;
      if (b < target.data.length) target.splitText(b);
      if (a > 0) target = target.splitText(a);
      if (!target.data.trim()) continue;
      const mark = document.createElement('mark');
      mark.className = 'eg-hl';
      mark.dataset.egHl = item.id;
      target.parentNode.insertBefore(mark, target);
      mark.appendChild(target);
      count++;
    }
    decorate(item);
    return count;
  }

  const marksOf = (id) => document.querySelectorAll(`mark.eg-hl[data-eg-hl="${CSS.escape(id)}"]`);

  function decorate(item) {
    for (const m of marksOf(item.id)) {
      m.dataset.color = COLORS.includes(item.color) ? item.color : 'yellow';
      m.classList.toggle('eg-hl-note', !!item.note);
      if (item.note) m.title = `Note: ${item.note}`; else m.removeAttribute('title');
    }
  }

  function unwrapMark(m) {
    const parent = m.parentNode;
    if (!parent) return;
    while (m.firstChild) parent.insertBefore(m.firstChild, m);
    m.remove();
    parent.normalize();
  }
  function unwrap(id) { for (const m of marksOf(id)) unwrapMark(m); found.delete(id); }

  function anchor(item) {
    if (found.has(item.id) && marksOf(item.id).length) return true;
    found.delete(item.id);
    const idx = buildIndex();
    const pos = locate(item.quote, idx);
    if (!pos || !wrap(pos.s, pos.e, idx, item)) return false;
    found.add(item.id);
    return true;
  }

  // ---------------------------------------------------------------- storage
  async function persist() {
    lastWritten = JSON.stringify(items);
    const key = `hl:${pageKey}`;
    if (items.length) await chrome.storage.local.set({ [key]: { url: pageKey, title: document.title.slice(0, 200), items, updated: Date.now() } });
    else await chrome.storage.local.remove(key);
  }

  function topOf(id) {
    const m = marksOf(id)[0];
    return m ? m.getBoundingClientRect().top + window.scrollY : Infinity;
  }

  function status() {
    return {
      url: pageKey,
      items: items.map((i) => ({ ...i, found: found.has(i.id), top: topOf(i.id) })).sort((a, b) => a.top - b.top || a.created - b.created)
        .map((i) => ({ ...i, top: Number.isFinite(i.top) ? Math.round(i.top) : null })),
    };
  }

  let retryTimers = [];
  async function restore() {
    const key = normUrl(location.href);
    if (key !== pageKey) {
      for (const m of document.querySelectorAll('mark.eg-hl')) unwrapMark(m);
      found.clear();
      pageKey = key;
    }
    const data = await chrome.storage.local.get([`hl:${pageKey}`, 'hl:settings']);
    settings = { ...settings, ...(data['hl:settings'] || {}) };
    items = data[`hl:${pageKey}`]?.items || [];
    lastWritten = JSON.stringify(items);
    const ids = new Set(items.map((i) => i.id));
    for (const m of document.querySelectorAll('mark.eg-hl')) if (!ids.has(m.dataset.egHl)) unwrapMark(m);
    for (const item of items) if (anchor(item)) decorate(item);
    // Content that loads later (comments, infinite lists) gets two more tries.
    retryTimers.forEach(clearTimeout);
    if (items.some((i) => !found.has(i.id))) retryTimers = [1500, 4000].map((ms) => setTimeout(() => items.forEach(anchor), ms));
    return status();
  }

  // ---------------------------------------------------------------- actions
  function highlightSelection(color) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return { error: 'no-selection' };
    const range = sel.getRangeAt(0);
    if (host && host.contains(range.commonAncestorContainer)) return { error: 'no-selection' };
    const idx = buildIndex();
    const off = rangeOffsets(range, idx);
    if (!off) return { error: 'no-text' };
    let { s, e } = off;
    while (s < e && /\s/.test(idx.text[s])) s++;
    while (e > s && /\s/.test(idx.text[e - 1])) e--;
    if (e <= s) return { error: 'no-text' };
    if (e - s > 10000) return { error: 'too-long' };
    const item = {
      id: `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      color: COLORS.includes(color) ? color : settings.lastColor || 'yellow',
      note: '',
      quote: { exact: idx.text.slice(s, e), prefix: idx.text.slice(Math.max(0, s - CTX), s), suffix: idx.text.slice(e, e + CTX) },
      created: Date.now(),
    };
    wrap(s, e, idx, item);
    found.add(item.id);
    items.push(item);
    sel.removeAllRanges();
    hidePalette();
    if (settings.lastColor !== item.color) { settings.lastColor = item.color; chrome.storage.local.set({ 'hl:settings': settings }); }
    persist();
    return { ok: true, item };
  }

  function setColor(id, color) {
    const item = items.find((i) => i.id === id);
    if (!item || !COLORS.includes(color)) return false;
    item.color = color;
    decorate(item);
    persist();
    return true;
  }

  function setNote(id, note) {
    const item = items.find((i) => i.id === id);
    if (!item) return false;
    item.note = String(note || '').trim().slice(0, 2000);
    decorate(item);
    persist();
    return true;
  }

  function remove(id) {
    unwrap(id);
    items = items.filter((i) => i.id !== id);
    persist();
    return true;
  }

  function jump(id) {
    const marks = [...marksOf(id)];
    if (!marks.length) return false;
    marks[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    for (const m of marks) { m.classList.remove('eg-hl-flash'); void m.offsetWidth; m.classList.add('eg-hl-flash'); }
    setTimeout(() => marks.forEach((m) => m.classList.remove('eg-hl-flash')), 2200);
    return true;
  }

  // ---------------------------------------------------------------- floating palette and highlight toolbar
  const UI_CSS = `
    :host{all:initial}
    [hidden]{display:none !important}
    .bubble{position:absolute;display:flex;align-items:center;gap:5px;padding:5px 7px;background:#11182e;color:#fff;border-radius:10px;
      box-shadow:0 8px 24px rgba(17,24,46,.28);font:600 12px/1.2 Inter,'Segoe UI',system-ui,sans-serif;pointer-events:auto;z-index:1}
    .dot{width:18px;height:18px;border-radius:50%;border:2px solid rgba(255,255,255,.85);cursor:pointer;padding:0}
    .dot:hover{transform:scale(1.12)}
    .dot[aria-pressed=true]{box-shadow:0 0 0 2px #f04457}
    .sep{width:1px;height:16px;background:rgba(255,255,255,.25)}
    .tbtn{background:transparent;border:0;color:#fff;font:inherit;cursor:pointer;padding:4px 7px;border-radius:6px;white-space:nowrap}
    .tbtn:hover{background:rgba(255,255,255,.16)}
    .tbtn.danger:hover{background:#c8283c}
    .note-box{position:absolute;display:flex;flex-direction:column;gap:6px;width:250px;padding:9px;background:#fff;color:#11182e;border:1px solid #e8dfe5;
      border-radius:10px;box-shadow:0 10px 28px rgba(17,24,46,.22);font:13px/1.4 Inter,'Segoe UI',system-ui,sans-serif;pointer-events:auto}
    .note-box textarea{width:100%;box-sizing:border-box;min-height:70px;resize:vertical;border:1px solid #d6cbd2;border-radius:8px;padding:6px 8px;font:inherit;color:inherit;outline:none}
    .note-box textarea:focus{border-color:#f04457;box-shadow:0 0 0 3px rgba(240,68,87,.15)}
    .row{display:flex;gap:6px;justify-content:flex-end}
    .nbtn{border:1px solid #d6cbd2;background:#fff;border-radius:8px;padding:5px 10px;font:600 12px system-ui,sans-serif;cursor:pointer;color:#11182e}
    .nbtn.primary{background:#f04457;border-color:#f04457;color:#fff}
    :focus-visible{outline:2px solid #fc9ea7;outline-offset:2px}
  `;
  let host = null, root = null, palette = null, toolbar = null, noteBox = null, toolbarFor = '';

  function ensureUi() {
    if (host?.isConnected) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    Object.assign(host.style, { position: 'absolute', top: '0', left: '0', width: '0', height: '0', overflow: 'visible', zIndex: '2147483646' });
    root = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(UI_CSS);
    root.adoptedStyleSheets = [sheet];
    palette = el('div', { class: 'bubble palette', role: 'toolbar', 'aria-label': 'Highlight colour', hidden: '' });
    for (const c of COLORS) {
      const dot = el('button', { class: 'dot', type: 'button', 'data-color': c, title: `Highlight ${NAMES[c].toLowerCase()}`, 'aria-label': `Highlight in ${NAMES[c].toLowerCase()}` });
      dot.style.background = SWATCH[c];
      dot.addEventListener('click', () => highlightSelection(c));
      palette.append(dot);
    }
    const noteBtn = el('button', { class: 'tbtn', type: 'button', title: 'Highlight and add a note' }, '+ Note');
    noteBtn.addEventListener('click', () => { const r = highlightSelection(settings.lastColor); if (r.ok) openNote(r.item.id); });
    palette.append(el('span', { class: 'sep' }), noteBtn);
    toolbar = el('div', { class: 'bubble toolbar', role: 'toolbar', 'aria-label': 'Highlight options', hidden: '' });
    noteBox = el('div', { class: 'note-box', hidden: '' });
    // Keep the page selection while clicking our buttons, and keep page shortcuts away from our text box.
    for (const node of [palette, toolbar]) node.addEventListener('mousedown', (e) => e.preventDefault());
    for (const type of ['keydown', 'keyup', 'keypress']) noteBox.addEventListener(type, (e) => e.stopPropagation());
    root.append(palette, toolbar, noteBox);
    document.documentElement.append(host);
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    node.append(...children);
    return node;
  }

  function place(node, rect) {
    node.hidden = false;
    const width = node.offsetWidth || 200;
    const left = Math.min(Math.max(4, rect.left + rect.width / 2 - width / 2), document.documentElement.clientWidth - width - 4) + window.scrollX;
    const above = rect.top - node.offsetHeight - 8;
    const top = (above > 4 ? above : rect.bottom + 8) + window.scrollY;
    Object.assign(node.style, { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` });
  }

  function hidePalette() { if (palette) palette.hidden = true; }
  function hideToolbar() { if (toolbar) toolbar.hidden = true; if (noteBox) noteBox.hidden = true; toolbarFor = ''; }

  function showToolbar(id, rect) {
    ensureUi();
    const item = items.find((i) => i.id === id);
    if (!item) return;
    toolbarFor = id;
    toolbar.replaceChildren();
    for (const c of COLORS) {
      const dot = el('button', { class: 'dot', type: 'button', 'data-color': c, 'aria-pressed': String(item.color === c), title: NAMES[c], 'aria-label': `Change to ${NAMES[c].toLowerCase()}` });
      dot.style.background = SWATCH[c];
      dot.addEventListener('click', () => { setColor(id, c); showToolbar(id, rect); });
      toolbar.append(dot);
    }
    const noteBtn = el('button', { class: 'tbtn note-btn', type: 'button' }, item.note ? 'Edit note' : '+ Note');
    noteBtn.addEventListener('click', () => openNote(id));
    const del = el('button', { class: 'tbtn danger del-btn', type: 'button', title: 'Remove highlight' }, 'Remove');
    del.addEventListener('click', () => { remove(id); hideToolbar(); });
    toolbar.append(el('span', { class: 'sep' }), noteBtn, del);
    noteBox.hidden = true;
    place(toolbar, rect);
  }

  function openNote(id) {
    ensureUi();
    const item = items.find((i) => i.id === id);
    const mark = marksOf(id)[0];
    if (!item || !mark) return;
    const ta = el('textarea', { 'aria-label': 'Note for this highlight', placeholder: 'Write a note…', maxlength: '2000' });
    ta.value = item.note || '';
    const save = el('button', { class: 'nbtn primary', type: 'button' }, 'Save note');
    const cancel = el('button', { class: 'nbtn', type: 'button' }, 'Cancel');
    save.addEventListener('click', () => { setNote(id, ta.value); hideToolbar(); });
    cancel.addEventListener('click', hideToolbar);
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save.click(); if (e.key === 'Escape') hideToolbar(); });
    noteBox.replaceChildren(el('b', {}, 'Note'), ta, el('div', { class: 'row' }, cancel, save));
    toolbar.hidden = true;
    place(noteBox, mark.getBoundingClientRect());
    ta.focus();
  }

  document.addEventListener('mouseup', (e) => {
    if (host && e.composedPath().includes(host)) return;
    setTimeout(() => {
      const sel = window.getSelection();
      if (!settings.palette || !sel || sel.isCollapsed || !sel.rangeCount || !sel.toString().trim()) { hidePalette(); return; }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      ensureUi();
      hideToolbar();
      place(palette, rect);
    }, 10);
  }, true);

  document.addEventListener('click', (e) => {
    if (host && e.composedPath().includes(host)) return;
    const mark = e.target.closest?.('mark.eg-hl');
    const sel = window.getSelection();
    if (mark && (!sel || sel.isCollapsed)) { showToolbar(mark.dataset.egHl, mark.getBoundingClientRect()); return; }
    if (toolbarFor) hideToolbar();
  }, true);

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { hidePalette(); hideToolbar(); } });

  // Changes made in the popup or in another tab with the same page.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes['hl:settings']) settings = { ...settings, ...(changes['hl:settings'].newValue || {}) };
    const change = changes[`hl:${pageKey}`];
    if (!change) return;
    const incoming = change.newValue?.items || [];
    if (JSON.stringify(incoming) === lastWritten) return;
    const keep = new Set(incoming.map((i) => i.id));
    for (const i of items) if (!keep.has(i.id)) unwrap(i.id);
    items = incoming;
    lastWritten = JSON.stringify(items);
    for (const i of items) if (anchor(i)) decorate(i);
  });

  // Single-page sites change the address without a reload.
  let lastHref = location.href;
  const onNavigate = () => {
    if (location.href === lastHref) return;
    lastHref = location.href;
    if (normUrl(location.href) !== pageKey) restore();
  };
  if (window.navigation) {
    window.navigation.addEventListener('currententrychange', onNavigate);
    window.navigation.addEventListener('navigatesuccess', onNavigate);
  }
  window.addEventListener('popstate', onNavigate);

  window.__egHL = { highlightSelection, setColor, setNote, remove, jump, restore, status, openNote };
  restore();
})();
