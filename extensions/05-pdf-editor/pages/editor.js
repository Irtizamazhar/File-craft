/* Editgoo PDF Editor: pdf.js draws the pages, the edits are kept as data in PDF points, pdf-lib writes the result
 * (js/pdf-save.js). Everything runs in this tab; the file is never uploaded. */
import * as pdfjsLib from '../lib/pdfjs/pdf.min.mjs';

const LIB = new URL('../lib/pdfjs/', import.meta.url).href;
pdfjsLib.GlobalWorkerOptions.workerSrc = `${LIB}pdf.worker.min.mjs`;

const { PDFLib, EGPdfSave, EGHandoff, EG } = globalThis;
const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const CSS_PER_PT = 96 / 72;
const ZOOMS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const MAX_FILE = 250 * 1024 * 1024;
const TEXT_COLORS = ['#111827', '#1d4ed8', '#dc2626', '#15803d'];
const HL_COLORS = ['#facc15', '#4ade80', '#f472b6', '#60a5fa'];
const { norm, ASCENT, LINE_HEIGHT } = EGPdfSave;
const HINTS = {
  select: 'Click an item to select it and drag to move it. Delete removes it. Double-click text to edit it.',
  text: 'Click on a page to add text. Click outside the box when you are done (Esc cancels).',
  highlight: 'Drag over the part of the page you want to highlight.',
  draw: 'Hold the mouse button down and drag to draw.',
  sign: 'Click on a page to place your signature.',
};

const state = {
  sources: [], // { id, name, bytes, doc (pdf.js), pdfPages: [] }
  pages: [], // { id, src, index, base, rot, annots: [] }
  zoom: 1,
  tool: 'select',
  colors: { text: TEXT_COLORS[0], highlight: HL_COLORS[0], draw: TEXT_COLORS[1] },
  size: 14,
  width: 2,
  selected: null, // { pageId, id }
  signature: null, // { src, ratio }
  undo: [],
  dirty: false,
};
const views = new Map(); // page id → { wrap, canvas, svg, key, rendering, task }
const thumbs = new Map(); // page id → { li, canvas, key, rendering }
let editing = null; // open text box
let gesture = null; // pointer gesture in progress

class UserError extends Error {}
const uid = () => Math.random().toString(36).slice(2, 10);
const rad = (deg) => (deg * Math.PI) / 180;
const dirOf = (deg) => [Math.cos(rad(deg)), Math.sin(rad(deg))];
const upOf = (deg) => [-Math.sin(rad(deg)), Math.cos(rad(deg))];
const scale = () => state.zoom * CSS_PER_PT;
const pageById = (id) => state.pages.find((p) => p.id === id);
const sourceOf = (p) => state.sources.find((s) => s.id === p.src);
const pdfPageOf = (p) => sourceOf(p).pdfPages[p.index];
const totalRot = (p) => norm(p.base + p.rot);
const viewportFor = (p, s = scale()) => pdfPageOf(p).getViewport({ scale: s, rotation: totalRot(p) });
const findAnnot = (sel = state.selected) => (sel ? pageById(sel.pageId)?.annots.find((a) => a.id === sel.id) : null);
const svgEl = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  return el;
};

function status(text) { $('status-text').textContent = text || HINTS[state.tool]; }
function warn(text) { $('status-warn').textContent = text || ''; $('status-warn').hidden = !text; }
function busy(text) { $('busy').hidden = !text; $('busy-text').textContent = text || ''; }
function toast(message, type = 'info', ms = 3200) { EG.toast(message, type, ms); }

function snapshot() {
  return { sources: [...state.sources], pages: structuredClone(state.pages) };
}
function pushUndo(snap = snapshot()) {
  state.undo.push(snap);
  if (state.undo.length > 60) state.undo.shift();
  state.dirty = true;
  $('undo').disabled = false;
}
function undo() {
  if (editing) closeTextEditor(false);
  const snap = state.undo.pop();
  if (!snap) return;
  state.sources = snap.sources;
  state.pages = snap.pages;
  state.selected = null;
  $('undo').disabled = !state.undo.length;
  renderAll();
}

/* ---------- opening files ---------- */

async function readSource(bytes, name) {
  if (bytes.length > MAX_FILE) throw new UserError(`“${name}” is ${EG.fmtBytes(bytes.length)}. Files over 250 MB are too large to edit in the browser.`);
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  if (!head.includes('%PDF-')) throw new UserError(`“${name}” is not a PDF file.`);
  let check;
  try {
    check = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  } catch {
    throw new UserError(`“${name}” could not be read. The file may be damaged.`);
  }
  if (check.isEncrypted) throw new UserError(`“${name}” is encrypted (password-protected or locked against changes), so it cannot be edited here.`);
  let doc;
  try {
    doc = await pdfjsLib.getDocument({
      data: bytes.slice(),
      isEvalSupported: false,
      enableXfa: false,
      wasmUrl: `${LIB}wasm/`,
      cMapUrl: `${LIB}cmaps/`,
      cMapPacked: true,
      iccUrl: `${LIB}iccs/`,
      useSystemFonts: true,
      verbosity: pdfjsLib.VerbosityLevel.ERRORS,
    }).promise;
  } catch (err) {
    if (err?.name === 'PasswordException') throw new UserError(`“${name}” is password-protected, so it cannot be edited here.`);
    throw new UserError(`“${name}” could not be opened: ${err?.message || err}`);
  }
  const pdfPages = [];
  for (let i = 1; i <= doc.numPages; i++) pdfPages.push(await doc.getPage(i));
  return { id: uid(), name, bytes, doc, pdfPages };
}

async function addFiles(files, { replace }) {
  const list = [...files];
  if (!list.length) return;
  if (editing) closeTextEditor(true);
  busy(replace ? 'Opening…' : 'Adding…');
  const before = snapshot();
  let added = 0;
  try {
    const sources = [];
    for (const file of list) {
      const bytes = file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : file.bytes; // File.bytes is a method in new Chrome
      sources.push(await readSource(bytes, file.name || 'document.pdf'));
    }
    if (replace) { state.sources = []; state.pages = []; state.selected = null; }
    for (const src of sources) {
      state.sources.push(src);
      src.pdfPages.forEach((pg, index) => {
        state.pages.push({ id: uid(), src: src.id, index, base: norm(pg.rotate || 0), rot: 0, annots: [] });
        added++;
      });
    }
    if (before.pages.length) pushUndo(before);
    else { state.undo = []; $('undo').disabled = true; state.dirty = false; }
    if (replace) fitWidth();
    renderAll();
    if (replace && before.pages.length) toast(`Opened ${sources[0].name}. Undo brings back the previous PDF.`);
    else if (!replace) toast(`Added ${added} page${added === 1 ? '' : 's'} at the end.`, 'success');
  } catch (err) {
    if (!(err instanceof UserError)) console.warn(err);
    toast(err instanceof UserError ? err.message : `Could not open the file: ${err?.message || err}`, 'error', 6000);
    warn(err instanceof UserError ? err.message : 'The file could not be opened.');
  } finally {
    busy('');
  }
}

function fitWidth() {
  const first = state.pages[0];
  if (!first) return;
  const avail = Math.max(320, $('view').clientWidth - 64);
  const w = viewportFor(first, CSS_PER_PT).width;
  state.zoom = Math.max(0.5, Math.min(1.5, Math.floor((avail / w) * 20) / 20));
}

/* ---------- rendering ---------- */

function renderAll() {
  const has = state.pages.length > 0;
  $('empty').hidden = has;
  for (const id of ['add-btn', 'save-btn']) $(id).disabled = !has;
  const names = [...new Set(state.pages.map((p) => sourceOf(p).name))];
  $('file-name').textContent = has ? `${names[0]}${names.length > 1 ? ` + ${names.length - 1} more` : ''} · ${state.pages.length} page${state.pages.length === 1 ? '' : 's'}` : '';
  $('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`;
  renderPages();
  renderThumbs();
  updateOptions();
  scheduleVisible();
}

function renderPages() {
  const container = $('pages');
  const keep = new Set(state.pages.map((p) => p.id));
  for (const [id, v] of views) if (!keep.has(id)) { v.task?.cancel(); v.wrap.remove(); views.delete(id); }
  state.pages.forEach((p, i) => {
    let v = views.get(p.id);
    if (!v) {
      const wrap = EG.el('div', { class: 'pe-page', 'data-id': p.id });
      const canvas = document.createElement('canvas');
      const svg = svgEl('svg', { class: 'pe-layer' });
      svg.addEventListener('pointerdown', (e) => onPointerDown(e, p.id));
      svg.addEventListener('dblclick', (e) => onDoubleClick(e, p.id));
      const label = EG.el('span', { class: 'pe-page-no' });
      wrap.append(canvas, svg, label);
      v = { wrap, canvas, svg, label, key: '', rendering: '' };
      views.set(p.id, v);
    }
    const vp = viewportFor(p);
    v.wrap.style.width = `${Math.round(vp.width)}px`;
    v.wrap.style.height = `${Math.round(vp.height)}px`;
    v.label.textContent = `Page ${i + 1}`;
    v.wrap.dataset.index = String(i + 1);
    container.append(v.wrap);
    drawLayer(p);
  });
}

async function renderCanvas(p, v) {
  const key = `${state.zoom}|${totalRot(p)}`;
  if (v.key === key || v.rendering === key) return;
  v.rendering = key;
  v.task?.cancel();
  const vp = viewportFor(p);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width * dpr));
  canvas.height = Math.max(1, Math.floor(vp.height * dpr));
  const task = pdfPageOf(p).render({ canvasContext: canvas.getContext('2d'), canvas, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
  v.task = task;
  try {
    await task.promise;
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') console.warn('Page render failed', err);
    if (v.rendering === key) v.rendering = '';
    return;
  }
  if (v.rendering !== key) return;
  canvas.dataset.rendered = key;
  v.canvas.replaceWith(canvas);
  v.canvas = canvas;
  v.key = key;
  v.rendering = '';
}

function renderThumbs() {
  const list = $('thumbs');
  const keep = new Set(state.pages.map((p) => p.id));
  for (const [id, t] of thumbs) if (!keep.has(id)) { t.li.remove(); thumbs.delete(id); }
  state.pages.forEach((p, i) => {
    let t = thumbs.get(p.id);
    if (!t) t = makeThumb(p);
    t.no.textContent = String(i + 1);
    t.view.setAttribute('aria-label', `Go to page ${i + 1}`);
    t.up.disabled = i === 0;
    t.down.disabled = i === state.pages.length - 1;
    t.del.disabled = state.pages.length === 1;
    list.append(t.li);
  });
}

const ICONS = {
  ccw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  cw: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  del: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
};
function iconButton(kind, label, onClick, extra = '') {
  const b = EG.el('button', { class: `pe-thumb-btn ${extra}`, type: 'button', title: label, 'aria-label': label, 'data-act': kind });
  const svg = svgEl('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  for (const d of ICONS[kind].match(/d="[^"]+"/g)) svg.append(svgEl('path', { d: d.slice(3, -1) }));
  b.append(svg);
  b.addEventListener('click', onClick);
  return b;
}

function makeThumb(p) {
  const id = p.id;
  const li = EG.el('li', { class: 'pe-thumb', draggable: 'true', 'data-id': id });
  const view = EG.el('button', { class: 'pe-thumb-view', type: 'button' });
  const canvas = document.createElement('canvas');
  view.append(canvas);
  view.addEventListener('click', () => views.get(id)?.wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  const no = EG.el('span', { class: 'pe-thumb-no' });
  const up = iconButton('up', 'Move page up', () => movePageBy(id, -1));
  const down = iconButton('down', 'Move page down', () => movePageBy(id, 1));
  const del = iconButton('del', 'Delete page', () => deletePage(id), 'danger');
  const bar = EG.el('div', { class: 'pe-thumb-bar' },
    iconButton('ccw', 'Rotate left', () => rotatePage(id, -90)), iconButton('cw', 'Rotate right', () => rotatePage(id, 90)), up, down, no, del);
  li.append(view, bar);
  li.addEventListener('dragstart', (e) => { e.dataTransfer.setData('application/x-eg-page', id); e.dataTransfer.effectAllowed = 'move'; li.classList.add('dragging'); });
  li.addEventListener('dragend', () => { li.classList.remove('dragging'); clearDropMarks(); });
  li.addEventListener('dragover', (e) => {
    if (!e.dataTransfer.types.includes('application/x-eg-page')) return;
    e.preventDefault();
    const r = li.getBoundingClientRect();
    clearDropMarks();
    li.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
  });
  li.addEventListener('drop', (e) => {
    const from = e.dataTransfer.getData('application/x-eg-page');
    if (!from) return;
    e.preventDefault();
    e.stopPropagation();
    const after = li.classList.contains('drop-after');
    clearDropMarks();
    movePageTo(from, id, after);
  });
  const t = { li, view, canvas, no, up, down, del, key: '', rendering: '' };
  thumbs.set(id, t);
  return t;
}
const clearDropMarks = () => document.querySelectorAll('.drop-before,.drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after'));

async function renderThumb(p, t) {
  const key = String(totalRot(p));
  if (t.key === key || t.rendering === key) return;
  t.rendering = key;
  const vp1 = viewportFor(p, 1);
  const s = Math.min(130 / vp1.width, 170 / vp1.height);
  const vp = viewportFor(p, s * 2); // 2× for sharp thumbnails
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  canvas.style.width = `${Math.round(vp.width / 2)}px`;
  try {
    await pdfPageOf(p).render({ canvasContext: canvas.getContext('2d'), canvas, viewport: vp }).promise;
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') console.warn('Thumbnail render failed', err);
    t.rendering = '';
    return;
  }
  if (t.rendering !== key) return;
  t.canvas.replaceWith(canvas);
  t.canvas = canvas;
  t.key = key;
  t.rendering = '';
}

let visibleQueued = false;
function scheduleVisible() {
  if (visibleQueued) return;
  visibleQueued = true;
  requestAnimationFrame(() => {
    visibleQueued = false;
    const vr = $('view').getBoundingClientRect();
    const sr = $('sidebar').getBoundingClientRect();
    for (const p of state.pages) {
      const v = views.get(p.id);
      if (v) {
        const r = v.wrap.getBoundingClientRect();
        if (r.bottom > vr.top - 900 && r.top < vr.bottom + 900) renderCanvas(p, v);
      }
      const t = thumbs.get(p.id);
      if (t) {
        const r = t.li.getBoundingClientRect();
        if (r.bottom > sr.top - 400 && r.top < sr.bottom + 400) renderThumb(p, t);
      }
    }
  });
}

/* ---------- annotation layer ---------- */

function annotNode(a) {
  if (a.type === 'highlight') {
    return svgEl('rect', { class: 'anno anno-hl', 'data-id': a.id, x: a.x, y: a.y, width: a.w, height: a.h, fill: a.color, 'fill-opacity': 0.35, style: 'mix-blend-mode:multiply' });
  }
  if (a.type === 'ink') {
    const g = svgEl('g', { class: 'anno anno-ink', 'data-id': a.id });
    const pts = (a.points.length === 1 ? [a.points[0], a.points[0]] : a.points).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
    g.append(svgEl('polyline', { points: pts, fill: 'none', stroke: a.color, 'stroke-width': a.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    return g;
  }
  if (a.type === 'text') {
    const t = svgEl('text', { class: 'anno anno-text', 'data-id': a.id, transform: `translate(${a.x} ${a.y}) rotate(${a.angle}) scale(1 -1)`, 'font-size': a.size, fill: a.color, 'font-family': 'Helvetica, Arial, sans-serif', style: 'white-space:pre' });
    String(a.text).split('\n').forEach((line, i) => {
      const span = svgEl('tspan', { x: 0, y: (i * a.size * LINE_HEIGHT).toFixed(2) });
      span.textContent = line || ' ';
      t.append(span);
    });
    return t;
  }
  if (a.type === 'image') {
    return svgEl('image', { class: 'anno anno-img', 'data-id': a.id, href: a.src, x: 0, y: -a.h, width: a.w, height: a.h, preserveAspectRatio: 'none', transform: `translate(${a.x} ${a.y}) rotate(${a.angle}) scale(1 -1)` });
  }
  return svgEl('g');
}

function drawLayer(p) {
  const v = views.get(p.id);
  if (!v) return;
  const vp = viewportFor(p);
  v.svg.setAttribute('width', vp.width);
  v.svg.setAttribute('height', vp.height);
  v.svg.setAttribute('viewBox', `0 0 ${vp.width} ${vp.height}`);
  v.svg.dataset.tool = state.tool;
  const g = svgEl('g', { transform: `matrix(${vp.transform.join(' ')})` });
  for (const a of p.annots) if (!(editing && editing.annot.id === a.id)) g.append(annotNode(a));
  if (gesture?.pageId === p.id && gesture.preview) g.append(gesture.preview);
  v.svg.replaceChildren(g);
  const sel = state.selected?.pageId === p.id ? findAnnot() : null;
  if (sel && !(editing && editing.annot.id === sel.id)) {
    const node = g.querySelector(`[data-id="${sel.id}"]`);
    if (node) {
      const b = node.getBBox();
      const pad = sel.type === 'ink' ? sel.width / 2 + 3 : 3;
      const tf = node.getAttribute('transform');
      g.append(svgEl('rect', { class: 'pe-sel', x: b.x - pad, y: b.y - pad, width: b.width + pad * 2, height: b.height + pad * 2, transform: tf }));
      if (sel.type === 'image') {
        const s = 10 / scale();
        g.append(svgEl('rect', { class: 'pe-handle', x: sel.w - s / 2, y: -s / 2, width: s, height: s, transform: tf, 'data-handle': 'resize' }));
      }
    }
  }
}

function redraw(pageId) {
  const p = pageById(pageId);
  if (p) drawLayer(p);
}

function select(sel) {
  const prev = state.selected;
  state.selected = sel;
  if (prev && prev.pageId !== sel?.pageId) redraw(prev.pageId);
  if (sel) redraw(sel.pageId);
  updateOptions();
}

/* ---------- pointer gestures ---------- */

function pointInfo(e, p) {
  const v = views.get(p.id);
  const r = v.svg.getBoundingClientRect();
  const vp = viewportFor(p);
  const cx = e.clientX - r.left;
  const cy = e.clientY - r.top;
  const [x, y] = vp.convertToPdfPoint(cx, cy);
  return { x, y, cx, cy, vp };
}

function onPointerDown(e, pageId) {
  if (e.button !== 0) return;
  const p = pageById(pageId);
  if (!p) return;
  if (editing) { closeTextEditor(true); if (state.tool === 'text') { e.preventDefault(); return; } }
  const pt = pointInfo(e, p);
  const target = e.target.closest?.('[data-id],[data-handle]');
  const svg = views.get(pageId).svg;

  if (state.tool === 'select') {
    if (target?.dataset.handle === 'resize') {
      const a = findAnnot();
      const up = upOf(a.angle);
      gesture = { kind: 'resize', pageId, before: snapshot(), a, top: [a.x + a.h * up[0], a.y + a.h * up[1]], ratio: a.h / a.w, moved: false };
    } else if (target?.dataset.id) {
      select({ pageId, id: target.dataset.id });
      gesture = { kind: 'move', pageId, before: snapshot(), a: findAnnot(), last: [pt.x, pt.y], moved: false };
    } else {
      select(null);
      return;
    }
  } else if (state.tool === 'text') {
    const hit = target?.dataset.id && p.annots.find((a) => a.id === target.dataset.id && a.type === 'text');
    e.preventDefault();
    if (hit) openTextEditor(p, hit, false);
    else newText(p, pt);
    return;
  } else if (state.tool === 'highlight') {
    gesture = { kind: 'highlight', pageId, start: [pt.x, pt.y], end: [pt.x, pt.y] };
    gesture.preview = svgEl('rect', { fill: state.colors.highlight, 'fill-opacity': 0.35 });
  } else if (state.tool === 'draw') {
    gesture = { kind: 'draw', pageId, points: [[pt.x, pt.y]] };
    gesture.preview = svgEl('polyline', { fill: 'none', stroke: state.colors.draw, 'stroke-width': state.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    updatePreview();
  } else if (state.tool === 'sign') {
    e.preventDefault();
    if (!state.signature) openSignatureDialog();
    else placeSignature(p, pt);
    return;
  }
  e.preventDefault();
  svg.setPointerCapture(e.pointerId);
  const move = (ev) => onPointerMove(ev, p);
  const up = (ev) => {
    svg.removeEventListener('pointermove', move);
    svg.removeEventListener('pointerup', up);
    svg.removeEventListener('pointercancel', up);
    onPointerUp(ev, p);
  };
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  if (gesture?.preview) drawLayer(p);
}

function updatePreview() {
  const g = gesture;
  if (!g?.preview) return;
  if (g.kind === 'highlight') {
    const [x0, y0] = g.start;
    const [x1, y1] = g.end;
    g.preview.setAttribute('x', Math.min(x0, x1));
    g.preview.setAttribute('y', Math.min(y0, y1));
    g.preview.setAttribute('width', Math.abs(x1 - x0));
    g.preview.setAttribute('height', Math.abs(y1 - y0));
  } else if (g.kind === 'draw') {
    const pts = g.points.length === 1 ? [g.points[0], g.points[0]] : g.points;
    g.preview.setAttribute('points', pts.map(([x, y]) => `${x},${y}`).join(' '));
  }
}

function onPointerMove(e, p) {
  const g = gesture;
  if (!g) return;
  const events = e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e];
  for (const ev of events) {
    const pt = pointInfo(ev, p);
    if (g.kind === 'highlight') g.end = [pt.x, pt.y];
    else if (g.kind === 'draw') {
      const [lx, ly] = g.points[g.points.length - 1];
      if (Math.hypot(pt.x - lx, pt.y - ly) * scale() >= 1.5) g.points.push([pt.x, pt.y]);
    } else if (g.kind === 'move') {
      const dx = pt.x - g.last[0];
      const dy = pt.y - g.last[1];
      if (!dx && !dy) continue;
      g.last = [pt.x, pt.y];
      translateAnnot(g.a, dx, dy);
      g.moved = true;
    } else if (g.kind === 'resize') {
      const dir = dirOf(g.a.angle);
      const up = upOf(g.a.angle);
      const w = Math.max(16, (pt.x - g.top[0]) * dir[0] + (pt.y - g.top[1]) * dir[1]);
      g.a.w = w;
      g.a.h = w * g.ratio;
      g.a.x = g.top[0] - g.a.h * up[0];
      g.a.y = g.top[1] - g.a.h * up[1];
      g.moved = true;
    }
  }
  if (g.kind === 'move' || g.kind === 'resize') drawLayer(p);
  else updatePreview();
}

function onPointerUp(e, p) {
  const g = gesture;
  gesture = null;
  if (!g) return;
  if ((g.kind === 'move' || g.kind === 'resize') && g.moved) pushUndo(g.before);
  if (g.kind === 'highlight') {
    const [x0, y0] = g.start;
    const [x1, y1] = g.end;
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    if (w * scale() >= 4 && h * scale() >= 4) {
      pushUndo();
      p.annots.push({ id: uid(), type: 'highlight', x: Math.min(x0, x1), y: Math.min(y0, y1), w, h, color: state.colors.highlight });
    }
  } else if (g.kind === 'draw') {
    pushUndo();
    p.annots.push({ id: uid(), type: 'ink', points: g.points.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]), width: state.width, color: state.colors.draw });
  }
  drawLayer(p);
}

function onDoubleClick(e, pageId) {
  if (state.tool !== 'select') return;
  const id = e.target.closest?.('[data-id]')?.dataset.id;
  const p = pageById(pageId);
  const a = p?.annots.find((x) => x.id === id);
  if (a?.type === 'text') openTextEditor(p, a, false);
}

function translateAnnot(a, dx, dy) {
  if (a.type === 'ink') a.points = a.points.map(([x, y]) => [x + dx, y + dy]);
  else { a.x += dx; a.y += dy; }
}

/* ---------- text ---------- */

function newText(p, pt) {
  const angle = totalRot(p);
  const up = upOf(angle);
  const size = state.size;
  const a = { id: uid(), type: 'text', x: pt.x - ASCENT * size * up[0], y: pt.y - ASCENT * size * up[1], angle, size, color: state.colors.text, text: '' };
  openTextEditor(p, a, true);
}

function openTextEditor(p, annot, isNew) {
  if (editing) closeTextEditor(true);
  const a = structuredClone(annot);
  const up = upOf(a.angle);
  const vp = viewportFor(p);
  const [tx, ty] = vp.convertToViewportPoint(a.x + ASCENT * a.size * up[0], a.y + ASCENT * a.size * up[1]);
  const v = views.get(p.id);
  const ta = EG.el('textarea', { class: 'pe-text-editor', spellcheck: 'false', 'aria-label': 'Text to add', rows: '1' });
  ta.value = a.text;
  Object.assign(ta.style, {
    left: `${tx}px`,
    top: `${ty}px`,
    fontSize: `${a.size * scale()}px`,
    color: a.color,
    transform: `rotate(${norm(totalRot(p) - a.angle)}deg)`,
  });
  editing = { pageId: p.id, annot: a, isNew, original: annot.text, ta };
  v.wrap.append(ta);
  drawLayer(p);
  ta.addEventListener('input', () => { a.text = ta.value; checkChars(ta.value); });
  ta.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') { ev.preventDefault(); closeTextEditor(false); }
    else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); closeTextEditor(true); }
    ev.stopPropagation();
  });
  ta.addEventListener('blur', () => setTimeout(() => { if (editing?.ta === ta) closeTextEditor(true); }, 0));
  setTimeout(() => ta.focus(), 0);
  checkChars(a.text);
  status('Type your text. Enter starts a new line; click outside the box or press Ctrl+Enter when done.');
}

function checkChars(text) {
  const bad = EGPdfSave.unsupportedChars(text);
  warn(bad.length ? `${bad.slice(0, 5).map((c) => `“${c}”`).join(' ')} cannot be saved with the built-in PDF font (Western European letters only) and will be written as “?”.` : '');
}

function closeTextEditor(commit) {
  if (!editing) return;
  const { pageId, annot, isNew, original, ta } = editing;
  editing = null;
  ta.remove();
  warn('');
  status();
  const p = pageById(pageId);
  if (!p) return;
  const text = annot.text.replace(/\s+$/, '');
  if (commit) {
    const idx = p.annots.findIndex((x) => x.id === annot.id);
    if (!text.trim()) {
      if (idx >= 0) { pushUndo(); p.annots.splice(idx, 1); }
    } else if (isNew || text !== original) {
      pushUndo();
      annot.text = text;
      if (idx >= 0) p.annots[idx] = annot;
      else p.annots.push(annot);
    }
  }
  if (state.selected && !p.annots.some((x) => x.id === state.selected.id)) state.selected = null;
  drawLayer(p);
}

/* ---------- signature ---------- */

const pad = { drawing: false, has: false, last: null, color: '#111827' };

function openSignatureDialog() {
  $('sign-error').hidden = true;
  const ctx = $('sign-pad').getContext('2d');
  ctx.clearRect(0, 0, $('sign-pad').width, $('sign-pad').height);
  pad.has = false;
  drawTypedPreview();
  $('sign-dialog').showModal();
}

function padPoint(e) {
  const c = $('sign-pad');
  const r = c.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height];
}

function drawTypedPreview() {
  const c = $('sign-preview');
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const text = $('sign-text').value.trim();
  if (!text) return;
  let size = 64;
  ctx.fillStyle = pad.color;
  ctx.textBaseline = 'middle';
  do { ctx.font = `${size}px ${$('sign-font').value}`; size -= 2; } while (ctx.measureText(text).width > c.width - 30 && size > 14);
  ctx.fillText(text, 15, c.height / 2);
}

/** Crop to the inked area and return a PNG data URL (or null when empty). */
function croppedPng(canvas) {
  const { width, height } = canvas;
  const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const m = 6;
  const w = Math.min(width, maxX + m) - Math.max(0, minX - m);
  const h = Math.min(height, maxY + m) - Math.max(0, minY - m);
  const out = document.createElement('canvas');
  out.width = w * 2;
  out.height = h * 2;
  const octx = out.getContext('2d');
  octx.scale(2, 2);
  octx.drawImage(canvas, Math.max(0, minX - m), Math.max(0, minY - m), w, h, 0, 0, w, h);
  return { src: out.toDataURL('image/png'), ratio: h / w };
}

function useSignature() {
  const typed = $('sign-tabs').querySelector('[data-tab="type"]').getAttribute('aria-selected') === 'true';
  let out;
  if (typed) {
    drawTypedPreview();
    out = croppedPng($('sign-preview'));
  } else {
    out = pad.has ? croppedPng($('sign-pad')) : null;
  }
  if (!out) {
    $('sign-error').textContent = typed ? 'Type your name first.' : 'Draw your signature first.';
    $('sign-error').hidden = false;
    return;
  }
  state.signature = out;
  $('sign-dialog').close();
  setTool('sign');
  status('Click on a page to place your signature.');
}

function placeSignature(p, pt) {
  const angle = totalRot(p);
  const pageW = Math.min(viewportFor(p, 1).width, viewportFor(p, 1).height);
  const w = Math.min(150, pageW * 0.4);
  const h = w * state.signature.ratio;
  const dir = dirOf(angle);
  const up = upOf(angle);
  pushUndo();
  const a = { id: uid(), type: 'image', x: pt.x - (w / 2) * dir[0] - (h / 2) * up[0], y: pt.y - (w / 2) * dir[1] - (h / 2) * up[1], w, h, angle, src: state.signature.src };
  p.annots.push(a);
  setTool('select');
  select({ pageId: p.id, id: a.id });
  status('Signature placed. Drag it to move it, or drag the corner square to resize it.');
}

/* ---------- pages ---------- */

function rotatePage(id, delta) {
  const p = pageById(id);
  if (!p) return;
  pushUndo();
  p.rot = norm(p.rot + delta);
  renderAll();
}

function deletePage(id) {
  if (state.pages.length <= 1) { toast('A PDF needs at least one page.', 'error'); return; }
  const i = state.pages.findIndex((p) => p.id === id);
  if (i < 0) return;
  pushUndo();
  state.pages.splice(i, 1);
  if (state.selected?.pageId === id) state.selected = null;
  renderAll();
  toast(`Page ${i + 1} deleted. Undo brings it back.`);
}

function movePageBy(id, delta) {
  const i = state.pages.findIndex((p) => p.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= state.pages.length) return;
  pushUndo();
  const [p] = state.pages.splice(i, 1);
  state.pages.splice(j, 0, p);
  renderAll();
  thumbs.get(id)?.li.querySelector(`[data-act="${delta < 0 ? 'up' : 'down'}"]`)?.focus();
}

function movePageTo(id, targetId, after) {
  if (id === targetId) return;
  const i = state.pages.findIndex((p) => p.id === id);
  if (i < 0) return;
  pushUndo();
  const [p] = state.pages.splice(i, 1);
  let j = state.pages.findIndex((x) => x.id === targetId);
  if (j < 0) j = state.pages.length;
  state.pages.splice(after ? j + 1 : j, 0, p);
  renderAll();
}

/* ---------- toolbar ---------- */

function setTool(tool) {
  if (editing) closeTextEditor(true);
  state.tool = tool;
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
  for (const v of views.values()) v.svg.dataset.tool = tool;
  if (tool !== 'select') select(null);
  updateOptions();
  status();
  if (tool === 'sign' && !state.signature && state.pages.length) openSignatureDialog();
}

function colorKey() {
  const a = findAnnot();
  if (state.tool === 'select' && a) return a.type === 'highlight' ? 'highlight' : a.type === 'ink' ? 'draw' : a.type === 'text' ? 'text' : null;
  return ['text', 'highlight', 'draw'].includes(state.tool) ? state.tool : null;
}

function updateOptions() {
  const a = state.tool === 'select' ? findAnnot() : null;
  const key = colorKey();
  $('opt-color').hidden = !key;
  $('opt-size').hidden = !(state.tool === 'text' || a?.type === 'text');
  $('opt-width').hidden = !(state.tool === 'draw' || a?.type === 'ink');
  $('new-signature').hidden = !(state.tool === 'sign' && state.signature);
  $('delete').disabled = !a;
  if (key) {
    const current = a ? a.color : state.colors[key];
    const palette = key === 'highlight' ? HL_COLORS : TEXT_COLORS;
    $('swatches').replaceChildren(...palette.map((c) => {
      const b = EG.el('button', { class: 'pe-swatch', type: 'button', 'data-color': c, 'aria-pressed': String(c === current), 'aria-label': `Colour ${c}`, style: `--c:${c}` });
      b.addEventListener('click', () => applyOption('color', c));
      return b;
    }));
    $('color-custom').value = current;
  }
  if (a?.type === 'text') $('size').value = String(a.size);
  else $('size').value = String(state.size);
  if (a?.type === 'ink') $('width').value = String(a.width);
  else $('width').value = String(state.width);
}

function applyOption(kind, value) {
  const a = state.tool === 'select' ? findAnnot() : null;
  if (a) {
    pushUndo();
    if (kind === 'color' && a.color !== undefined) a.color = value;
    if (kind === 'size' && a.type === 'text') a.size = value;
    if (kind === 'width' && a.type === 'ink') a.width = value;
    redraw(state.selected.pageId);
  } else if (kind === 'color') state.colors[colorKey()] = value;
  else if (kind === 'size') state.size = value;
  else if (kind === 'width') state.width = value;
  if (editing && kind !== 'width') {
    if (kind === 'color') { editing.annot.color = value; editing.ta.style.color = value; }
    if (kind === 'size') { editing.annot.size = value; editing.ta.style.fontSize = `${value * scale()}px`; }
  }
  updateOptions();
}

function deleteSelected() {
  const a = findAnnot();
  if (!a) return;
  const p = pageById(state.selected.pageId);
  pushUndo();
  p.annots = p.annots.filter((x) => x.id !== a.id);
  const pageId = p.id;
  state.selected = null;
  redraw(pageId);
  updateOptions();
}

function setZoom(z) {
  if (editing) closeTextEditor(true);
  const view = $('view');
  const ratio = view.scrollTop / Math.max(1, view.scrollHeight);
  state.zoom = Math.max(ZOOMS[0], Math.min(ZOOMS[ZOOMS.length - 1], z));
  renderAll();
  view.scrollTop = ratio * view.scrollHeight;
}

async function save() {
  if (editing) closeTextEditor(true);
  if (!state.pages.length) return;
  busy('Saving…');
  try {
    const { bytes, replaced } = await EGPdfSave.build(PDFLib, state.sources.map((s) => ({ id: s.id, name: s.name, bytes: s.bytes })), state.pages);
    const base = (sourceOf(state.pages[0]).name || 'document.pdf').replace(/\.pdf$/i, '') || 'document';
    const name = `${base}-edited.pdf`;
    EG.download(name, new Blob([bytes], { type: 'application/pdf' }));
    state.dirty = false;
    toast(replaced.length ? `Saved ${name}. ${replaced.length} unsupported character${replaced.length === 1 ? ' was' : 's were'} written as “?”.` : `Saved ${name}.`, 'success', 4000);
  } catch (err) {
    console.warn(err);
    toast(`Could not save the PDF: ${err?.message || err}`, 'error', 6000);
  } finally {
    busy('');
  }
}

/* ---------- wiring ---------- */

$('open-btn').addEventListener('click', () => $('open-file').click());
$('choose-btn').addEventListener('click', () => $('open-file').click());
$('add-btn').addEventListener('click', () => $('add-file').click());
$('open-file').addEventListener('change', (e) => { addFiles(e.target.files, { replace: true }); e.target.value = ''; });
$('add-file').addEventListener('change', (e) => { addFiles(e.target.files, { replace: false }); e.target.value = ''; });
$('save-btn').addEventListener('click', save);
$('undo').addEventListener('click', undo);
$('delete').addEventListener('click', deleteSelected);
$('zoom-in').addEventListener('click', () => setZoom(ZOOMS.find((z) => z > state.zoom + 0.001) ?? state.zoom));
$('zoom-out').addEventListener('click', () => setZoom([...ZOOMS].reverse().find((z) => z < state.zoom - 0.001) ?? state.zoom));
for (const b of document.querySelectorAll('[data-tool]')) b.addEventListener('click', () => setTool(b.dataset.tool));
$('size').addEventListener('change', () => applyOption('size', Number($('size').value)));
$('width').addEventListener('change', () => applyOption('width', Number($('width').value)));
$('color-custom').addEventListener('change', () => applyOption('color', $('color-custom').value));
$('new-signature').addEventListener('click', openSignatureDialog);
$('view').addEventListener('scroll', scheduleVisible, { passive: true });
$('sidebar').addEventListener('scroll', scheduleVisible, { passive: true });
window.addEventListener('resize', scheduleVisible);

// Drop files: on the empty page they open, on an open document they are added at the end.
const view = $('view');
view.addEventListener('dragover', (e) => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  view.classList.add('drag-over');
});
view.addEventListener('dragleave', (e) => { if (e.target === view || !view.contains(e.relatedTarget)) view.classList.remove('drag-over'); });
view.addEventListener('drop', (e) => {
  if (!e.dataTransfer.files.length) return;
  e.preventDefault();
  view.classList.remove('drag-over');
  addFiles(e.dataTransfer.files, { replace: !state.pages.length });
});

document.addEventListener('keydown', (e) => {
  if ($('sign-dialog').open) return;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); undo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && state.selected) { e.preventDefault(); deleteSelected(); return; }
  if (e.key === 'Escape') { select(null); setTool('select'); return; }
  const tool = { v: 'select', t: 'text', h: 'highlight', d: 'draw', s: 'sign' }[e.key.toLowerCase()];
  if (tool && state.pages.length) setTool(tool);
});

window.addEventListener('beforeunload', (e) => { if (state.dirty) e.preventDefault(); });

// Signature dialog
EG.tabs($('sign-tabs'), () => { $('sign-error').hidden = true; drawTypedPreview(); }, $('sign-form'));
const padCanvas = $('sign-pad');
padCanvas.addEventListener('pointerdown', (e) => {
  pad.drawing = true;
  pad.last = padPoint(e);
  padCanvas.setPointerCapture(e.pointerId);
  const ctx = padCanvas.getContext('2d');
  ctx.fillStyle = pad.color;
  ctx.beginPath();
  ctx.arc(pad.last[0], pad.last[1], 1.6, 0, Math.PI * 2);
  ctx.fill();
  pad.has = true;
});
padCanvas.addEventListener('pointermove', (e) => {
  if (!pad.drawing) return;
  const ctx = padCanvas.getContext('2d');
  ctx.strokeStyle = pad.color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const pt = padPoint(ev);
    ctx.beginPath();
    ctx.moveTo(pad.last[0], pad.last[1]);
    ctx.lineTo(pt[0], pt[1]);
    ctx.stroke();
    pad.last = pt;
  }
  pad.has = true;
});
const endPad = () => { pad.drawing = false; };
padCanvas.addEventListener('pointerup', endPad);
padCanvas.addEventListener('pointercancel', endPad);
$('sign-clear').addEventListener('click', () => {
  padCanvas.getContext('2d').clearRect(0, 0, padCanvas.width, padCanvas.height);
  pad.has = false;
});
$('sign-text').addEventListener('input', drawTypedPreview);
$('sign-font').addEventListener('change', drawTypedPreview);
for (const b of $('sign-colors').querySelectorAll('[data-color]')) {
  b.style.setProperty('--c', b.dataset.color);
  b.addEventListener('click', () => {
    pad.color = b.dataset.color;
    for (const x of $('sign-colors').querySelectorAll('[data-color]')) x.setAttribute('aria-pressed', String(x === b));
    drawTypedPreview();
  });
}
$('sign-cancel').addEventListener('click', () => {
  $('sign-dialog').close();
  if (!state.signature) setTool('select');
});
$('sign-use').addEventListener('click', useSignature);

// Read-only view of the document model for automated tests.
globalThis.EGPdfEditorModel = () => ({ pages: structuredClone(state.pages), sources: state.sources.map((s) => s.name), zoom: state.zoom, tool: state.tool, selected: state.selected });

status();
updateOptions();

// A PDF handed over by the popup ("Open this tab's PDF").
const handoff = /^#handoff=([\w-]+)$/.exec(location.hash);
if (handoff) {
  history.replaceState(null, '', location.pathname);
  EGHandoff.take(handoff[1]).then((file) => {
    if (file?.bytes) addFiles([{ name: file.name, bytes: new Uint8Array(file.bytes) }], { replace: true });
    else toast('The PDF from the tab is no longer available. Open the file here instead.', 'error', 6000);
  }).catch(() => toast('The PDF from the tab could not be loaded. Open the file here instead.', 'error', 6000));
}
