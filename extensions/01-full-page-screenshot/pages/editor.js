'use strict';
// Editgoo Screenshot editor: loads the capture from IndexedDB, lets you draw arrows, boxes, blur (pixelate) and text,
// and exports PNG / JPG / PDF or copies a PNG. Everything stays in this tab.
(async () => {
  const FONT = "Inter,'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif";
  const base = EG.$('#base');
  const overlay = EG.$('#overlay');
  const wrap = EG.$('#wrap');
  const bctx = base.getContext('2d');
  const octx = overlay.getContext('2d');
  const qualityEl = EG.$('#quality');
  const sizeEl = EG.$('#size');
  const colorEl = EG.$('#color');

  const state = { tool: 'arrow', color: '#f04457', size: 4, index: 0 };
  let shot = null;
  let k = 1; // device pixels per CSS pixel of the captured page
  const parts = []; // { image, width, height, ops: [], redo: [] }
  let drag = null;
  let lastBox = null;
  let textBox = null;

  const part = () => parts[state.index];

  // ------------------------------------------------------------------ drawing
  const norm = (o) => ({ x: Math.min(o.x1, o.x2), y: Math.min(o.y1, o.y2), w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) });

  function luminance(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }

  function drawArrow(ctx, o) {
    const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
    const len = Math.hypot(o.x2 - o.x1, o.y2 - o.y1);
    const head = Math.min(len * 0.6, Math.max(12 * o.k, o.width * 4));
    ctx.save();
    ctx.strokeStyle = o.color;
    ctx.fillStyle = o.color;
    ctx.lineWidth = o.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(o.x1, o.y1);
    ctx.lineTo(o.x2 - Math.cos(ang) * head * 0.7, o.y2 - Math.sin(ang) * head * 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o.x2, o.y2);
    ctx.lineTo(o.x2 - head * Math.cos(ang - 0.42), o.y2 - head * Math.sin(ang - 0.42));
    ctx.lineTo(o.x2 - head * Math.cos(ang + 0.42), o.y2 - head * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function pixelate(ctx, source, r, block) {
    const x = Math.max(0, Math.round(r.x));
    const y = Math.max(0, Math.round(r.y));
    const w = Math.min(source.width - x, Math.round(r.w));
    const h = Math.min(source.height - y, Math.round(r.h));
    if (w < 1 || h < 1) return;
    const tw = Math.max(1, Math.round(w / block));
    const th = Math.max(1, Math.round(h / block));
    const tmp = new OffscreenCanvas(tw, th);
    const t = tmp.getContext('2d');
    t.imageSmoothingEnabled = true;
    t.imageSmoothingQuality = 'medium';
    t.drawImage(source, x, y, w, h, 0, 0, tw, th);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, tw, th, x, y, w, h);
    ctx.restore();
  }

  function drawOp(ctx, canvas, op) {
    if (op.type === 'arrow') return drawArrow(ctx, op);
    if (op.type === 'rect') {
      const r = norm(op);
      ctx.save();
      ctx.strokeStyle = op.color;
      ctx.lineWidth = op.width;
      ctx.lineJoin = 'round';
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.restore();
      return undefined;
    }
    if (op.type === 'blur') return pixelate(ctx, canvas, norm(op), op.block);
    if (op.type === 'text') {
      ctx.save();
      ctx.font = `700 ${op.font}px ${FONT}`;
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, op.font / 6);
      ctx.strokeStyle = luminance(op.color) > 0.6 ? 'rgba(17,24,46,.85)' : 'rgba(255,255,255,.9)';
      op.text.split('\n').forEach((line, i) => {
        ctx.strokeText(line, op.x, op.y + i * op.font * 1.15);
        ctx.fillStyle = op.color;
        ctx.fillText(line, op.x, op.y + i * op.font * 1.15);
      });
      ctx.restore();
    }
    return undefined;
  }

  function renderPart(p, ctx, canvas) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(p.image, 0, 0);
    for (const op of p.ops) drawOp(ctx, canvas, op);
  }

  // ------------------------------------------------------------------ preview on the overlay canvas
  function clearPreview() {
    if (lastBox) octx.clearRect(lastBox.x, lastBox.y, lastBox.w, lastBox.h);
    lastBox = null;
  }

  function preview() {
    clearPreview();
    if (!drag) return;
    const op = makeOp(drag);
    const pad = op.width * 6 + 20 * k;
    const r = norm(drag);
    lastBox = { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
    if (op.type === 'blur') {
      octx.save();
      octx.fillStyle = 'rgba(17,24,46,.18)';
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.setLineDash([6 * k, 4 * k]);
      octx.lineWidth = 1.5 * k;
      octx.strokeStyle = '#11182e';
      octx.strokeRect(r.x, r.y, r.w, r.h);
      octx.restore();
    } else {
      drawOp(octx, overlay, op);
    }
  }

  function makeOp(d) {
    const op = { type: state.tool, x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, color: state.color, width: state.size * k, k };
    if (op.type === 'blur') op.block = Math.max(4, Math.round((6 + state.size * 2) * k));
    return op;
  }

  // ------------------------------------------------------------------ history
  function updateHistory() {
    const p = part();
    EG.$('#undo').disabled = !p || !p.ops.length;
    EG.$('#redo').disabled = !p || !p.redo.length;
  }

  function commit(op) {
    const p = part();
    p.ops.push(op);
    p.redo = [];
    drawOp(bctx, base, op);
    updateHistory();
  }

  function undo() {
    const p = part();
    if (!p?.ops.length) return;
    p.redo.push(p.ops.pop());
    renderPart(p, bctx, base);
    updateHistory();
  }

  function redo() {
    const p = part();
    if (!p?.redo.length) return;
    const op = p.redo.pop();
    p.ops.push(op);
    drawOp(bctx, base, op);
    updateHistory();
  }

  // ------------------------------------------------------------------ pointer + text
  const ratio = () => base.width / base.getBoundingClientRect().width;

  function toImage(e) {
    const r = overlay.getBoundingClientRect();
    const s = base.width / r.width;
    return {
      x: Math.max(0, Math.min(base.width, (e.clientX - r.left) * s)),
      y: Math.max(0, Math.min(base.height, (e.clientY - r.top) * s)),
    };
  }

  function closeText(save) {
    if (!textBox) return;
    const { input, x, y, font, color } = textBox;
    textBox = null;
    const text = input.value.trim();
    input.remove();
    if (save && text) commit({ type: 'text', x, y, text, font, color });
  }

  function openText(p) {
    closeText(true);
    const font = Math.round((14 + state.size * 3) * k);
    const cssFont = font / ratio();
    const input = EG.el('input', {
      class: 'ed-text',
      type: 'text',
      'aria-label': 'Text to add',
      placeholder: 'Type, then Enter',
      style: { left: `${p.x / ratio()}px`, top: `${p.y / ratio()}px`, fontSize: `${cssFont}px`, color: state.color, fontFamily: FONT },
    });
    textBox = { input, x: p.x, y: p.y, font, color: state.color };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); closeText(true); }
      if (e.key === 'Escape') { e.preventDefault(); closeText(false); }
      e.stopPropagation();
    });
    input.addEventListener('blur', () => setTimeout(() => closeText(true), 0));
    wrap.append(input);
    setTimeout(() => input.focus(), 0);
  }

  overlay.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !part()) return;
    e.preventDefault();
    const p = toImage(e);
    if (state.tool === 'text') { openText(p); return; }
    closeText(true);
    drag = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    overlay.setPointerCapture(e.pointerId);
  });

  overlay.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = toImage(e);
    drag.x2 = p.x;
    drag.y2 = p.y;
    preview();
  });

  const finish = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    clearPreview();
    const r = norm(d);
    const big = state.tool === 'arrow' ? Math.hypot(r.w, r.h) >= 6 * k : r.w >= 4 * k && r.h >= 4 * k;
    if (big) commit(makeOp(d));
  };
  overlay.addEventListener('pointerup', finish);
  overlay.addEventListener('pointercancel', () => { drag = null; clearPreview(); });

  // ------------------------------------------------------------------ toolbar
  function setTool(tool) {
    closeText(true);
    state.tool = tool;
    overlay.dataset.tool = tool;
    for (const b of EG.$$('[data-tool]', EG.$('#tools'))) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
    savePrefs();
  }

  function setColor(color) {
    state.color = color.toLowerCase();
    colorEl.value = state.color;
    for (const b of EG.$$('.ed-color')) b.setAttribute('aria-pressed', String(b.dataset.color === state.color));
    if (textBox) { textBox.color = state.color; textBox.input.style.color = state.color; }
    savePrefs();
  }

  function setSize(size) {
    state.size = Math.max(1, Math.min(10, Number(size) || 4));
    sizeEl.value = state.size;
    EG.$('#size-value').textContent = state.size;
    savePrefs();
  }

  let prefsReady = false;
  const savePrefs = () => {
    if (prefsReady) EG.store.set('prefs', { tool: state.tool, color: state.color, size: state.size, quality: qualityEl.value });
  };

  for (const b of EG.$$('.ed-color')) {
    b.style.setProperty('--c', b.dataset.color);
    b.setAttribute('aria-label', b.title);
    b.addEventListener('click', () => setColor(b.dataset.color));
  }
  for (const b of EG.$$('[data-tool]', EG.$('#tools'))) b.addEventListener('click', () => setTool(b.dataset.tool));
  colorEl.addEventListener('input', () => setColor(colorEl.value));
  sizeEl.addEventListener('input', () => setSize(sizeEl.value));
  qualityEl.addEventListener('change', savePrefs);
  EG.$('#undo').addEventListener('click', undo);
  EG.$('#redo').addEventListener('click', redo);

  document.addEventListener('keydown', (e) => {
    if (textBox || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range') return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if ((e.ctrlKey || e.metaKey) && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tool = { a: 'arrow', b: 'rect', p: 'blur', t: 'text' }[key];
    if (tool) setTool(tool);
  });

  // ------------------------------------------------------------------ export
  const host = () => (EG.hostname(shot?.url || '') || 'page').replace(/^www\./, '').replace(/[^a-z0-9.-]+/gi, '-');
  function stamp() {
    const d = new Date(shot?.createdAt || Date.now());
    const p2 = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  }
  const fileName = (ext, whole = false) => `editgoo-screenshot-${host()}-${stamp()}${parts.length > 1 && !whole ? `-part${state.index + 1}` : ''}.${ext}`;

  const toBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The image is too large to export.'))), type, quality);
  });

  async function busy(button, fn) {
    closeText(true);
    const buttons = EG.$$('.ed-export button');
    for (const b of buttons) b.disabled = true;
    try {
      await fn();
    } catch (err) {
      EG.toast(err.message || String(err), 'error', 4000);
    } finally {
      for (const b of buttons) b.disabled = false;
    }
  }

  EG.$('#save-png').addEventListener('click', (e) => busy(e.currentTarget, async () => {
    EG.download(fileName('png'), await toBlob(base, 'image/png'));
  }));

  EG.$('#save-jpg').addEventListener('click', (e) => busy(e.currentTarget, async () => {
    EG.download(fileName('jpg'), await toBlob(base, 'image/jpeg', Number(qualityEl.value)));
  }));

  EG.$('#save-pdf').addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const quality = Number(qualityEl.value);
    const pages = [];
    for (let i = 0; i < parts.length; i += 1) {
      let blob;
      if (i === state.index) {
        blob = await toBlob(base, 'image/jpeg', quality);
      } else {
        const c = new OffscreenCanvas(parts[i].width, parts[i].height);
        renderPart(parts[i], c.getContext('2d'), c);
        blob = await c.convertToBlob({ type: 'image/jpeg', quality });
      }
      pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: parts[i].width, height: parts[i].height, scale: k });
    }
    EG.download(fileName('pdf', true), EGPdf.build(pages, { title: shot.title || 'Screenshot' }));
  }));

  EG.$('#copy').addEventListener('click', (e) => busy(e.currentTarget, async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(base, 'image/png') })]);
    } catch (err) {
      throw new Error(`Copy failed: ${err.message || err}. Use PNG instead.`);
    }
    EG.toast('Screenshot copied', 'ok');
  }));

  // ------------------------------------------------------------------ parts
  function showPart(i) {
    closeText(true);
    drag = null;
    state.index = i;
    const p = part();
    base.width = p.width;
    base.height = p.height;
    overlay.width = p.width;
    overlay.height = p.height;
    lastBox = null;
    wrap.style.width = `${Math.round(p.width / k)}px`;
    renderPart(p, bctx, base);
    for (const b of EG.$$('button', EG.$('#parts'))) b.setAttribute('aria-pressed', String(Number(b.dataset.part) === i));
    const label = { visible: 'Visible part', area: 'Selected area', full: 'Full page' }[shot.mode] || 'Screenshot';
    EG.$('#info').textContent = `${label} · ${p.width} × ${p.height} px${shot.url ? ` · ${EG.hostname(shot.url)}` : ''} · ${EG.fmtDate(shot.createdAt)}`;
    updateHistory();
  }

  // ------------------------------------------------------------------ load
  const prefs = await EG.store.get('prefs', {}).catch(() => ({}));
  if (prefs.quality && EG.$(`option[value="${prefs.quality}"]`, qualityEl)) qualityEl.value = prefs.quality;
  setTool(['arrow', 'rect', 'blur', 'text'].includes(prefs.tool) ? prefs.tool : 'arrow');
  setColor(/^#[0-9a-f]{6}$/i.test(prefs.color || '') ? prefs.color : '#f04457');
  setSize(prefs.size || 4);
  prefsReady = true;

  const id = new URLSearchParams(location.search).get('id');
  shot = id ? await EGShots.get(id).catch(() => null) : null;
  if (!shot?.parts?.length) {
    EG.$('#missing').hidden = false;
    for (const b of EG.$$('.ed-export button, #toolbar button, #toolbar input')) b.disabled = true;
    document.body.dataset.ready = 'missing';
    return;
  }
  k = shot.scale > 0 ? shot.scale : 1;
  for (const p of shot.parts) {
    const image = await createImageBitmap(p.blob);
    parts.push({ image, width: image.width, height: image.height, ops: [], redo: [] });
  }
  if (shot.title) document.title = `${shot.title} – Screenshot editor`;
  if (shot.notes?.length) {
    const notes = EG.$('#notes');
    for (const n of shot.notes) notes.append(EG.el('p', { class: 'eg-notice eg-notice-warn' }, n));
    notes.hidden = false;
  }
  if (parts.length > 1) {
    const box = EG.$('#parts');
    parts.forEach((_, i) => box.append(EG.el('button', { class: 'eg-btn eg-btn-sm', type: 'button', 'data-part': String(i), onclick: () => showPart(i) }, `Part ${i + 1}`)));
    box.hidden = false;
  }
  EG.$('#stage').hidden = false;
  showPart(0);
  document.body.dataset.ready = 'yes';
})();
