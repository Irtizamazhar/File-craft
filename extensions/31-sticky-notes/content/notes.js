/* Sticky Notes page script. Runs on a page only after you click the toolbar icon (activeTab) or, if you turned on
   "show automatically", on the sites you allowed. Notes live in a shadow root (page styles cannot change them) and
   are positioned in page coordinates. Saved per page address in chrome.storage.local ("sn:<address>"). */
(() => {
  'use strict';
  if (window.__egSticky) { window.__egSticky.refresh(); return; }

  const COLORS = { yellow: '#fff3a6', pink: '#ffd7e1', green: '#d3f4cf', blue: '#d5e9ff', purple: '#e8dcff' };
  const COLOR_NAMES = { yellow: 'Yellow', pink: 'Pink', green: 'Green', blue: 'Blue', purple: 'Purple' };
  const MIN_W = 170, MIN_H = 110, MAX_W = 900, MAX_H = 900;
  const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_ga|ref_src)$/i;

  const normUrl = (href) => {
    const u = new URL(href);
    u.hash = '';
    for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
    return u.origin + u.pathname + (u.searchParams.toString() ? `?${u.searchParams}` : '');
  };

  const CSS = `
    :host{all:initial}
    .note{position:absolute;display:flex;flex-direction:column;border-radius:10px;box-shadow:0 10px 26px rgba(30,20,40,.22),0 1px 3px rgba(30,20,40,.18);
      font:13px/1.45 Inter,'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif;color:#11182e;overflow:hidden;pointer-events:auto;box-sizing:border-box;border:1px solid rgba(0,0,0,.08)}
    .note *{box-sizing:border-box}
    .bar{display:flex;align-items:center;gap:4px;padding:5px 6px 5px 8px;cursor:grab;background:rgba(0,0,0,.05);touch-action:none;user-select:none}
    .bar:active{cursor:grabbing}
    .dot{width:14px;height:14px;border-radius:50%;border:1px solid rgba(0,0,0,.25);padding:0;cursor:pointer}
    .dot[aria-pressed=true]{outline:2px solid #11182e;outline-offset:1px}
    .spacer{flex:1}
    .btn{border:0;background:transparent;border-radius:6px;min-width:22px;height:22px;padding:0 4px;cursor:pointer;color:#3a3f52;font:700 13px/1 system-ui,sans-serif}
    .btn:hover{background:rgba(0,0,0,.09)}
    .btn.armed{background:#c8283c;color:#fff;font-size:11px;padding:0 7px}
    textarea{flex:1;width:100%;border:0;outline:none;resize:none;background:transparent;padding:8px 10px;font:inherit;color:inherit;min-height:40px}
    .foot{display:flex;justify-content:space-between;align-items:center;padding:2px 10px 5px;font-size:10.5px;color:rgba(17,24,46,.6)}
    .resize{position:absolute;right:0;bottom:0;width:16px;height:16px;cursor:nwse-resize;touch-action:none;
      background:linear-gradient(135deg,transparent 50%,rgba(0,0,0,.25) 50%,rgba(0,0,0,.25) 60%,transparent 60%,transparent 72%,rgba(0,0,0,.25) 72%,rgba(0,0,0,.25) 82%,transparent 82%)}
    .note.min{height:auto!important}
    .note.min textarea,.note.min .foot,.note.min .resize{display:none}
    .note.min .bar{background:rgba(0,0,0,.07)}
    .title{font-size:11.5px;font-weight:700;max-width:140px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:none}
    .note.min .title{display:block}
    .note.flash{animation:flash .9s ease-out 2}
    @keyframes flash{50%{box-shadow:0 0 0 5px rgba(240,68,87,.55),0 10px 26px rgba(30,20,40,.22)}}
    :focus-visible{outline:2px solid #f04457;outline-offset:1px}
  `;

  let host = null, root = null;
  let pageKey = '';
  let notes = []; // [{ id, text, x, y, w, h, color, minimized, created, updated }]
  let lastWritten = '';
  const timers = new Map();

  function ensureHost() {
    if (host && host.isConnected) return;
    host = document.createElement('div');
    host.id = 'editgoo-sticky-notes-host';
    Object.assign(host.style, { position: 'absolute', top: '0', left: '0', width: '0', height: '0', overflow: 'visible', zIndex: '2147483646' });
    root = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS); // constructed sheets are not blocked by the page's content security policy
    root.adoptedStyleSheets = [sheet];
    document.documentElement.append(host);
  }

  const fmtTime = (ts) => new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  async function save() {
    const record = { url: pageKey, title: document.title.slice(0, 200), notes, updated: Date.now() };
    lastWritten = JSON.stringify(notes);
    if (notes.length) await chrome.storage.local.set({ [`sn:${pageKey}`]: record });
    else await chrome.storage.local.remove(`sn:${pageKey}`);
  }
  function saveSoon(ms = 400) {
    clearTimeout(timers.get('save'));
    timers.set('save', setTimeout(() => save().catch(() => {}), ms));
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    node.append(...children);
    return node;
  }

  function applyGeometry(node, note) {
    Object.assign(node.style, { left: `${note.x}px`, top: `${note.y}px`, width: `${note.w}px`, height: `${note.h}px`, background: COLORS[note.color] || COLORS.yellow });
    node.classList.toggle('min', !!note.minimized);
  }

  function firstLine(text) { return (String(text || '').split('\n').find((l) => l.trim()) || 'Note').trim(); }

  function renderNote(note) {
    let node = root.querySelector(`.note[data-id="${note.id}"]`);
    if (node) {
      applyGeometry(node, note);
      const ta = node.querySelector('textarea');
      if (root.activeElement !== ta && ta.value !== note.text) ta.value = note.text;
      node.querySelector('.title').textContent = firstLine(note.text);
      node.querySelector('.time').textContent = fmtTime(note.updated);
      for (const d of node.querySelectorAll('.dot')) d.setAttribute('aria-pressed', String(d.dataset.color === note.color));
      return node;
    }
    const find = () => notes.find((n) => n.id === note.id);
    const ta = el('textarea', { placeholder: 'Write a note…', 'aria-label': 'Note text', spellcheck: 'true' });
    ta.value = note.text;
    ta.addEventListener('input', () => {
      const n = find();
      if (!n) return;
      n.text = ta.value.slice(0, 20000);
      n.updated = Date.now();
      node.querySelector('.title').textContent = firstLine(n.text);
      saveSoon();
    });
    // Keep page shortcuts (e.g. "j", "/" on some sites) from reacting while typing in a note.
    for (const type of ['keydown', 'keyup', 'keypress']) ta.addEventListener(type, (e) => e.stopPropagation());

    const dots = Object.keys(COLORS).map((c) => el('button', {
      class: 'dot', type: 'button', 'data-color': c, title: COLOR_NAMES[c], 'aria-label': `${COLOR_NAMES[c]} note`,
      'aria-pressed': String(c === note.color), onclick: () => { const n = find(); n.color = c; n.updated = Date.now(); renderNote(n); save(); },
    }));
    dots.forEach((d, i) => { d.style.background = Object.values(COLORS)[i]; });
    const minBtn = el('button', { class: 'btn min-btn', type: 'button', title: 'Minimise', 'aria-label': 'Minimise note', onclick: () => {
      const n = find(); n.minimized = !n.minimized; minBtn.textContent = n.minimized ? '▢' : '–';
      minBtn.setAttribute('aria-label', n.minimized ? 'Expand note' : 'Minimise note'); renderNote(n); save();
    } }, note.minimized ? '▢' : '–');
    let armTimer = 0;
    const delBtn = el('button', { class: 'btn del-btn', type: 'button', title: 'Delete note', 'aria-label': 'Delete note', onclick: () => {
      if (delBtn.classList.contains('armed') || !find()?.text.trim()) { clearTimeout(armTimer); removeNote(note.id); return; }
      delBtn.classList.add('armed'); delBtn.textContent = 'Delete?';
      armTimer = setTimeout(() => { delBtn.classList.remove('armed'); delBtn.textContent = '×'; }, 3000);
    } }, '×');
    const bar = el('div', { class: 'bar', title: 'Drag to move' }, ...dots, el('span', { class: 'title' }), el('span', { class: 'spacer' }), minBtn, delBtn);
    const resize = el('div', { class: 'resize', title: 'Drag to resize' });
    node = el('div', { class: 'note', 'data-id': note.id, role: 'note', 'aria-label': 'Sticky note' }, bar, ta,
      el('div', { class: 'foot' }, el('span', { class: 'time' }, fmtTime(note.updated)), el('span', {}, 'Editgoo')), resize);

    // Drag (header) and resize (corner) with pointer events.
    const startDrag = (event, mode) => {
      if (event.button !== 0 || (mode === 'move' && event.target.closest('button'))) return;
      event.preventDefault();
      const n = find();
      const start = { px: event.pageX, py: event.pageY, x: n.x, y: n.y, w: n.w, h: n.h };
      const target = event.currentTarget;
      target.setPointerCapture(event.pointerId);
      const move = (e) => {
        if (mode === 'move') { n.x = Math.max(0, Math.round(start.x + e.pageX - start.px)); n.y = Math.max(0, Math.round(start.y + e.pageY - start.py)); }
        else { n.w = Math.min(MAX_W, Math.max(MIN_W, Math.round(start.w + e.pageX - start.px))); n.h = Math.min(MAX_H, Math.max(MIN_H, Math.round(start.h + e.pageY - start.py))); }
        applyGeometry(node, n);
      };
      const end = () => {
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerup', end);
        target.removeEventListener('pointercancel', end);
        n.updated = Date.now();
        save();
      };
      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', end);
      target.addEventListener('pointercancel', end);
    };
    bar.addEventListener('pointerdown', (e) => startDrag(e, 'move'));
    resize.addEventListener('pointerdown', (e) => startDrag(e, 'resize'));

    applyGeometry(node, note);
    node.querySelector('.title').textContent = firstLine(note.text);
    root.append(node);
    return node;
  }

  function removeNote(id) {
    notes = notes.filter((n) => n.id !== id);
    root?.querySelector(`.note[data-id="${id}"]`)?.remove();
    save();
  }

  function renderAll() {
    if (!notes.length && !host) return;
    ensureHost();
    const ids = new Set(notes.map((n) => n.id));
    for (const node of root.querySelectorAll('.note')) if (!ids.has(node.dataset.id)) node.remove();
    for (const n of notes) renderNote(n);
  }

  async function load() {
    pageKey = normUrl(location.href);
    const data = await chrome.storage.local.get(`sn:${pageKey}`);
    notes = data[`sn:${pageKey}`]?.notes || [];
    lastWritten = JSON.stringify(notes);
    if (host) root.replaceChildren();
    renderAll();
  }

  function add(text = '') {
    ensureHost();
    const offset = (notes.length % 6) * 26;
    const w = 240, h = 180;
    const now = Date.now();
    const note = {
      id: `n${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, text: String(text).slice(0, 20000),
      x: Math.max(0, Math.round(window.scrollX + Math.min(document.documentElement.clientWidth, window.innerWidth) - w - 40 - offset)),
      y: Math.max(0, Math.round(window.scrollY + 70 + offset)), w, h, color: 'yellow', minimized: false, created: now, updated: now,
    };
    notes.push(note);
    const node = renderNote(note);
    save();
    const ta = node.querySelector('textarea');
    ta.focus();
    window.addEventListener('focus', () => ta.focus(), { once: true });
    return note.id;
  }

  function focusNote(id) {
    const node = root?.querySelector(`.note[data-id="${id}"]`);
    if (!node) return false;
    node.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    node.classList.remove('flash');
    void node.offsetWidth;
    node.classList.add('flash');
    return true;
  }

  // Changes made elsewhere (the popup, another tab with the same page) are applied here.
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = area === 'local' && changes[`sn:${pageKey}`];
    if (!change) return;
    const incoming = change.newValue?.notes || [];
    if (JSON.stringify(incoming) === lastWritten) return;
    notes = incoming;
    lastWritten = JSON.stringify(notes);
    renderAll();
  });

  // Single-page apps change the address without reloading.
  let lastHref = location.href;
  const onNavigate = () => {
    if (location.href === lastHref) return;
    lastHref = location.href;
    if (normUrl(location.href) !== pageKey) load();
  };
  if (window.navigation) {
    window.navigation.addEventListener('currententrychange', onNavigate); // also fires for history.pushState
    window.navigation.addEventListener('navigatesuccess', onNavigate);
  }
  window.addEventListener('popstate', onNavigate);

  window.__egSticky = {
    add,
    focus: focusNote,
    refresh: load,
    count: () => notes.length,
    key: () => pageKey,
  };
  load();
})();
