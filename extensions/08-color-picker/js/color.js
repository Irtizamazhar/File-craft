/* Editgoo Color Picker – colour parsing, conversion (HEX ↔ RGB ↔ HSL) and palette clustering. No DOM needed.
   Classic script: self.EGColor (popup, injected picker and tests). */
(function (root) {
  'use strict';

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const byte = (v) => clamp(Math.round(Number(v)), 0, 255);

  /** Parses #rgb, #rrggbb, #rrggbbaa, rrggbb, rgb()/rgba() and hsl()/hsla() (comma or space syntax). Alpha is ignored. */
  function parse(input) {
    const s = String(input ?? '').trim().toLowerCase();
    let m = /^#?([0-9a-f]{3}|[0-9a-f]{4})$/.exec(s);
    if (m) {
      const [r, g, b] = m[1].split('').map((c) => parseInt(c + c, 16));
      return { r, g, b };
    }
    m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
    if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16) };
    m = /^rgba?\(\s*([^)]*)\)$/.exec(s);
    if (m) {
      const parts = m[1].split(/[\s,/]+/).filter(Boolean);
      if (parts.length < 3) return null;
      const ch = parts.slice(0, 3).map((p) => (p.endsWith('%') ? (parseFloat(p) * 255) / 100 : parseFloat(p)));
      if (ch.some((v) => !Number.isFinite(v))) return null;
      return { r: byte(ch[0]), g: byte(ch[1]), b: byte(ch[2]) };
    }
    m = /^hsla?\(\s*([^)]*)\)$/.exec(s);
    if (m) {
      const parts = m[1].split(/[\s,/]+/).filter(Boolean);
      if (parts.length < 3) return null;
      const h = parseFloat(parts[0]);
      const sat = parseFloat(parts[1]);
      const light = parseFloat(parts[2]);
      if (![h, sat, light].every(Number.isFinite)) return null;
      return hslToRgb({ h, s: sat, l: light });
    }
    return null;
  }

  const hex2 = (v) => byte(v).toString(16).padStart(2, '0');
  const toHex = ({ r, g, b }) => `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase();

  /** { h: 0–360, s: 0–100, l: 0–100 } (unrounded). */
  function rgbToHsl({ r, g, b }) {
    const R = r / 255, G = g / 255, B = b / 255;
    const max = Math.max(R, G, B), min = Math.min(R, G, B);
    const l = (max + min) / 2;
    const d = max - min;
    if (d === 0) return { h: 0, s: 0, l: l * 100 };
    const s = d / (1 - Math.abs(2 * l - 1));
    let h;
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
    return { h, s: s * 100, l: l * 100 };
  }

  function hslToRgb({ h, s, l }) {
    const H = ((Number(h) % 360) + 360) % 360;
    const S = clamp(Number(s), 0, 100) / 100;
    const L = clamp(Number(l), 0, 100) / 100;
    const c = (1 - Math.abs(2 * L - 1)) * S;
    const x = c * (1 - Math.abs(((H / 60) % 2) - 1));
    const m = L - c / 2;
    const [r1, g1, b1] = H < 60 ? [c, x, 0] : H < 120 ? [x, c, 0] : H < 180 ? [0, c, x] : H < 240 ? [0, x, c] : H < 300 ? [x, 0, c] : [c, 0, x];
    return { r: byte((r1 + m) * 255), g: byte((g1 + m) * 255), b: byte((b1 + m) * 255) };
  }

  const toRgbString = ({ r, g, b }) => `rgb(${byte(r)}, ${byte(g)}, ${byte(b)})`;
  function toHslString(rgb) {
    const { h, s, l } = rgbToHsl(rgb);
    return `hsl(${Math.round(h) % 360}, ${Math.round(s)}%, ${Math.round(l)}%)`;
  }

  /** All three formats for a colour (any accepted input), or null. */
  function formats(input) {
    const rgb = typeof input === 'object' && input ? input : parse(input);
    if (!rgb) return null;
    return { hex: toHex(rgb), rgb: toRgbString(rgb), hsl: toHslString(rgb), value: { r: byte(rgb.r), g: byte(rgb.g), b: byte(rgb.b) } };
  }

  /** Perceptual distance ("redmean" weighting of RGB): 0 = identical, about 765 = black vs white. */
  function distance(a, b) {
    const rmean = (a.r + b.r) / 2;
    const dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b;
    return Math.sqrt((2 + rmean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rmean) / 256) * db * db);
  }

  /** Readable text colour (#11182E or #FFFFFF) on a background. */
  function textOn(rgb) {
    const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    return lum > 0.6 ? '#11182E' : '#FFFFFF';
  }

  /**
   * Groups near-identical colours. items: [{ rgb: [r,g,b] | {r,g,b}, weight }]. The heaviest colour of each group
   * represents it (so the palette shows real page colours). Returns the top `max` with their share in percent.
   */
  function cluster(items, { threshold = 24, max = 12 } = {}) {
    const list = items
      .map((it) => ({ rgb: Array.isArray(it.rgb) ? { r: it.rgb[0], g: it.rgb[1], b: it.rgb[2] } : it.rgb, weight: Number(it.weight) || 0 }))
      .filter((it) => it.rgb && it.weight > 0)
      .sort((a, b) => b.weight - a.weight);
    const groups = [];
    for (const it of list) {
      const near = groups.find((g) => distance(g.rgb, it.rgb) < threshold);
      if (near) { near.weight += it.weight; near.count++; } else groups.push({ rgb: it.rgb, weight: it.weight, count: 1 });
    }
    const total = groups.reduce((sum, g) => sum + g.weight, 0) || 1;
    return groups.sort((a, b) => b.weight - a.weight).slice(0, max)
      .map((g) => ({ hex: toHex(g.rgb), rgb: g.rgb, share: (g.weight / total) * 100, count: g.count }));
  }

  /** CSS custom properties and JSON exports for a palette. */
  function toCss(palette) {
    return `:root {\n${palette.map((c, i) => `  --color-${i + 1}: ${c.hex.toLowerCase()};`).join('\n')}\n}\n`;
  }
  function toJson(palette) {
    return `${JSON.stringify(palette.map((c) => ({ hex: c.hex, rgb: toRgbString(c.rgb), hsl: toHslString(c.rgb), share: Math.round(c.share * 10) / 10 })), null, 2)}\n`;
  }

  const api = { parse, toHex, rgbToHsl, hslToRgb, toRgbString, toHslString, formats, distance, textOn, cluster, toCss, toJson };
  root.EGColor = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
