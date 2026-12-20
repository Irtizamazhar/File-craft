/* Editgoo Image Resizer – decoding, resizing and encoding with canvas (all local). Classic script: self.EGImage.
   Re-encoding through a canvas drops EXIF/GPS metadata; the EXIF orientation is applied first (createImageBitmap). */
(function (root) {
  'use strict';

  const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  const MAX_SIDE = 16384;

  /** Output MIME type: 'same' keeps JPG/PNG/WebP, other inputs (GIF, BMP, AVIF, SVG…) become PNG. */
  function outputType(format, inputType) {
    if (MIME[format]) return MIME[format];
    return EXT[inputType] ? inputType : 'image/png';
  }

  /**
   * Plan the output size. settings: { mode: 'size'|'percent'|'original', width, height, lock, fit: 'stretch'|'cover'|'contain',
   * percent, noEnlarge }. Returns { width, height, draw: { sx, sy, sw, sh, dx, dy, dw, dh } }.
   */
  function plan(srcW, srcH, s) {
    const full = { sx: 0, sy: 0, sw: srcW, sh: srcH };
    let w = srcW;
    let h = srcH;
    let draw = null;
    if (s.mode === 'percent') {
      const p = Math.max(1, Math.min(1000, Number(s.percent) || 100)) / 100;
      w = srcW * p;
      h = srcH * p;
    } else if (s.mode === 'size') {
      const W = Number(s.width) > 0 ? Number(s.width) : 0;
      const H = Number(s.height) > 0 ? Number(s.height) : 0;
      if (W && !H) { w = W; h = (srcH * W) / srcW; }
      else if (H && !W) { h = H; w = (srcW * H) / srcH; }
      else if (W && H) {
        if (s.lock || s.fit === 'inside') {
          const k = Math.min(W / srcW, H / srcH);
          w = srcW * k; h = srcH * k;
        } else if (s.fit === 'cover') {
          const k = Math.max(W / srcW, H / srcH);
          const sw = W / k, sh = H / k;
          w = W; h = H;
          draw = { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh, dx: 0, dy: 0, dw: W, dh: H };
        } else if (s.fit === 'contain') {
          const k = Math.min(W / srcW, H / srcH);
          const dw = srcW * k, dh = srcH * k;
          w = W; h = H;
          draw = { ...full, dx: (W - dw) / 2, dy: (H - dh) / 2, dw, dh };
        } else { w = W; h = H; } // stretch
      }
    }
    // Do not enlarge: only for proportional results (percent, one side, fit inside).
    if (s.noEnlarge && !draw && (w > srcW || h > srcH) && !(s.mode === 'size' && !s.lock && s.fit === 'stretch' && Number(s.width) > 0 && Number(s.height) > 0)) {
      const k = Math.min(srcW / w, srcH / h);
      w *= k; h *= k;
    }
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    w = Math.max(1, Math.round(w * k));
    h = Math.max(1, Math.round(h * k));
    if (draw) {
      draw = { ...draw, dx: draw.dx * k, dy: draw.dy * k, dw: draw.dw * k, dh: draw.dh * k };
      return { width: w, height: h, draw };
    }
    return { width: w, height: h, draw: { ...full, dx: 0, dy: 0, dw: w, dh: h } };
  }

  /** Decodes a Blob (EXIF orientation applied). Falls back to <img> for SVG. */
  async function decode(blob) {
    try {
      return await createImageBitmap(blob);
    } catch {
      if (typeof Image === 'undefined') throw new Error('This image format is not supported.');
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('This file is not an image Chrome can open.')); img.src = url; });
        const w = img.naturalWidth || 1024, h = img.naturalHeight || 1024;
        const c = new OffscreenCanvas(w, h);
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        return c.transferToImageBitmap();
      } finally { URL.revokeObjectURL(url); }
    }
  }

  /** Draws the source into the planned canvas. Big reductions go in halving steps for a sharper, smoother result. */
  function render(source, p, { background = '#ffffff', type = 'image/png' } = {}) {
    let src = source;
    let { sx, sy, sw, sh } = p.draw;
    while (sw / 2 >= p.draw.dw && sh / 2 >= p.draw.dh && sw > 2 && sh > 2) {
      const step = new OffscreenCanvas(Math.max(1, Math.round(sw / 2)), Math.max(1, Math.round(sh / 2)));
      const sctx = step.getContext('2d');
      sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(src, sx, sy, sw, sh, 0, 0, step.width, step.height);
      src = step; sx = 0; sy = 0; sw = step.width; sh = step.height;
    }
    const canvas = new OffscreenCanvas(p.width, p.height);
    const ctx = canvas.getContext('2d');
    if (type === 'image/jpeg' || p.draw.dw < p.width || p.draw.dh < p.height) {
      // JPG has no transparency; padding of "contain" also gets the background colour.
      if (type === 'image/jpeg' || background) { ctx.fillStyle = background || '#ffffff'; ctx.fillRect(0, 0, p.width, p.height); }
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, sx, sy, sw, sh, p.draw.dx, p.draw.dy, p.draw.dw, p.draw.dh);
    return canvas;
  }

  const encode = (canvas, type, quality) => canvas.convertToBlob(type === 'image/png' ? { type } : { type, quality });

  /**
   * Full pipeline for one image. settings: plan settings + { format, quality (1–100), background, targetKB }.
   * With targetKB, JPG/WebP quality is found by binary search; if even low quality is too big (or PNG), the size is
   * reduced in 10% steps. Returns { blob, width, height, type, quality, note }.
   */
  async function processImage(input, settings) {
    const bitmap = await decode(input);
    try {
      const type = outputType(settings.format, input.type);
      const opts = { background: settings.background || '#ffffff', type };
      let p = plan(bitmap.width, bitmap.height, settings);
      const maxQ = Math.min(1, Math.max(0.01, (Number(settings.quality) || 82) / 100));
      const target = Number(settings.targetKB) > 0 ? Number(settings.targetKB) * 1024 : 0;
      let canvas = render(bitmap, p, opts);
      if (!target) {
        const blob = await encode(canvas, type, maxQ);
        return { blob, width: p.width, height: p.height, type, quality: type === 'image/png' ? null : maxQ, note: '' };
      }
      let scaled = false;
      for (let round = 0; round < 14; round++) {
        if (type === 'image/png') {
          const blob = await encode(canvas, type);
          if (blob.size <= target) return { blob, width: p.width, height: p.height, type, quality: null, note: scaled ? 'Made smaller to reach the size limit' : '' };
        } else {
          let best = null;
          let lo = 0.05, hi = maxQ;
          const top = await encode(canvas, type, hi);
          if (top.size <= target) best = { blob: top, q: hi };
          else {
            for (let i = 0; i < 7; i++) {
              const mid = (lo + hi) / 2;
              const blob = await encode(canvas, type, mid);
              if (blob.size <= target) { best = { blob, q: mid }; lo = mid; } else hi = mid;
            }
            if (!best) {
              const low = await encode(canvas, type, 0.05);
              if (low.size <= target) best = { blob: low, q: 0.05 };
            }
          }
          if (best) return { blob: best.blob, width: p.width, height: p.height, type, quality: best.q, note: scaled ? 'Made smaller to reach the size limit' : '' };
        }
        if (p.width <= 16 || p.height <= 16) break;
        p = plan(bitmap.width, bitmap.height, { mode: 'size', width: Math.round(p.width * 0.9), height: 0 });
        canvas = render(bitmap, p, opts);
        scaled = true;
      }
      const blob = await encode(canvas, type, 0.05);
      return { blob, width: p.width, height: p.height, type, quality: type === 'image/png' ? null : 0.05, note: 'Could not reach the size limit' };
    } finally {
      bitmap.close?.();
    }
  }

  /** "photo.jpeg" + image/webp → "photo-resized.webp". */
  function outputName(name, type) {
    const base = String(name || 'image').replace(/\.[^.]+$/, '') || 'image';
    return `${base}-resized.${EXT[type] || 'png'}`;
  }

  /** Makes names unique inside a ZIP: a.jpg, a (2).jpg … */
  function uniqueNames(names) {
    const seen = new Map();
    return names.map((n) => {
      const key = n.toLowerCase();
      const count = (seen.get(key) || 0) + 1;
      seen.set(key, count);
      return count === 1 ? n : n.replace(/(\.[^.]+)?$/, ` (${count})$1`);
    });
  }

  root.EGImage = { MIME, EXT, outputType, plan, decode, render, encode, processImage, outputName, uniqueNames };
})(typeof self !== 'undefined' ? self : globalThis);
