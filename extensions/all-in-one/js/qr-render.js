/* Editgoo QR Code Generator – builds the module matrix with qrcode-generator (MIT) and draws it to a canvas or SVG.
   Classic script: self.EGQR. Needs lib/qrcode/qrcode.js + qrcode_UTF8.js loaded first (global `qrcode`). */
(function (root) {
  'use strict';

  const HEX = /^#[0-9a-f]{6}$/i;
  const safeColor = (value, fallback) => (HEX.test(value) ? value.toLowerCase() : fallback);

  /**
   * Module matrix for a text (UTF-8, byte mode). With a logo, error correction is H and the version is at least 4,
   * so the logo covers a small share of the code. Throws Error('…too much data…') when it does not fit.
   */
  function make(text, ecLevel = 'M', withLogo = false) {
    const level = withLogo ? 'H' : (['L', 'M', 'Q', 'H'].includes(ecLevel) ? ecLevel : 'M');
    const build = (version) => {
      const qr = root.qrcode(version, level);
      qr.addData(text, 'Byte');
      qr.make();
      return qr;
    };
    let qr;
    try {
      qr = build(0);
      if (withLogo && qr.getModuleCount() < 33) qr = build(4);
    } catch (err) {
      throw new Error('Too much data for one QR code. Shorten the text or choose a lower error correction level.');
    }
    const count = qr.getModuleCount();
    return { count, version: (count - 17) / 4, level, isDark: (r, c) => qr.isDark(r, c) };
  }

  /** Horizontal runs of dark modules per row: [[row, startCol, length], …] (fewer shapes to draw). */
  function runs(matrix) {
    const out = [];
    for (let r = 0; r < matrix.count; r++) {
      let c = 0;
      while (c < matrix.count) {
        if (!matrix.isDark(r, c)) { c++; continue; }
        let end = c;
        while (end + 1 < matrix.count && matrix.isDark(r, end + 1)) end++;
        out.push([r, c, end - c + 1]);
        c = end + 1;
      }
    }
    return out;
  }

  /** Logo box in module units, centred: { x, y, box, pad }. */
  function logoBox(matrix, margin, scale) {
    const total = matrix.count + margin * 2;
    const box = matrix.count * Math.min(0.3, Math.max(0.1, scale || 0.2));
    return { x: (total - box) / 2, y: (total - box) / 2, box, pad: 1 };
  }

  /**
   * Draws the code on a 2D context of `size` × `size` px. Module edges are rounded to whole pixels, so the image
   * stays sharp at any size. opts: { size, margin, fg, bg, logo (CanvasImageSource), logoScale }.
   */
  function draw(ctx, matrix, opts) {
    const size = opts.size;
    const margin = Math.max(0, opts.margin | 0);
    const fg = safeColor(opts.fg, '#000000');
    const bg = safeColor(opts.bg, '#ffffff');
    const total = matrix.count + margin * 2;
    const cell = size / total;
    const px = (v) => Math.round(v * cell);
    ctx.save();
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = fg;
    for (const [r, c, len] of runs(matrix)) {
      const x0 = px(c + margin), x1 = px(c + len + margin), y0 = px(r + margin), y1 = px(r + 1 + margin);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    if (opts.logo) {
      const { x, y, box, pad } = logoBox(matrix, margin, opts.logoScale);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect((x - pad) * cell, (y - pad) * cell, (box + pad * 2) * cell, (box + pad * 2) * cell, pad * cell);
      ctx.fill();
      const w = opts.logo.width || opts.logo.naturalWidth;
      const h = opts.logo.height || opts.logo.naturalHeight;
      const fit = Math.min((box * cell) / w, (box * cell) / h);
      const dw = w * fit, dh = h * fit;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(opts.logo, x * cell + (box * cell - dw) / 2, y * cell + (box * cell - dh) / 2, dw, dh);
    }
    ctx.restore();
  }

  /** PNG blob of the code. */
  function toPngBlob(matrix, opts) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = opts.size;
    draw(canvas.getContext('2d'), matrix, opts);
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the PNG.'))), 'image/png'));
  }

  /** Standalone SVG (vector modules; the logo is embedded as a PNG data URI). */
  function toSvg(matrix, opts) {
    const margin = Math.max(0, opts.margin | 0);
    const fg = safeColor(opts.fg, '#000000');
    const bg = safeColor(opts.bg, '#ffffff');
    const total = matrix.count + margin * 2;
    const d = runs(matrix).map(([r, c, len]) => `M${c + margin} ${r + margin}h${len}v1h-${len}z`).join('');
    let logo = '';
    if (opts.logoDataUrl && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(opts.logoDataUrl)) {
      const { x, y, box, pad } = logoBox(matrix, margin, opts.logoScale);
      const n = (v) => +v.toFixed(3);
      logo = `<rect x="${n(x - pad)}" y="${n(y - pad)}" width="${n(box + pad * 2)}" height="${n(box + pad * 2)}" rx="${pad}" fill="${bg}"/>`
        + `<image x="${n(x)}" y="${n(y)}" width="${n(box)}" height="${n(box)}" preserveAspectRatio="xMidYMid meet" xlink:href="${opts.logoDataUrl}"/>`;
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${opts.size}" height="${opts.size}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">`
      + `<rect width="${total}" height="${total}" fill="${bg}"/><path fill="${fg}" d="${d}"/>${logo}</svg>\n`;
  }

  /** WCAG relative luminance and contrast ratio of two #rrggbb colours. */
  function luminance(hex) {
    const v = [1, 3, 5].map((i) => parseInt(safeColor(hex, '#000000').slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }

  root.EGQR = { make, runs, draw, toPngBlob, toSvg, luminance, contrast, logoBox, safeColor };
})(typeof self !== 'undefined' ? self : globalThis);
