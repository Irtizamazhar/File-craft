#!/usr/bin/env node
// Draws icons/icon16.png, icon32.png, icon48.png, icon128.png for every extension in _shared/catalog.json
// (development only; needs `npm install` in _shared/tools for sharp + lucide-static).
//   16/32 (toolbar): brand-coral tile with the tool's white glyph, so the extensions can be told apart.
//   48/128 (extensions page, Chrome Web Store): the Editgoo logo, unchanged and only scaled proportionally,
//                    with a small coral badge holding the tool glyph.
// Also writes _shared/brand/icons-preview.png (all 128 px icons) for a visual check.
//   node scripts/make-icons.mjs            all extensions (overwrites icons)
//   node scripts/make-icons.mjs 07 12      only these
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(path.join(ROOT, '_shared', 'tools', 'package.json'));
const sharp = req('sharp');
const LUCIDE = path.join(path.dirname(req.resolve('lucide-static/package.json')), 'icons');
const LOGO = path.join(ROOT, '_shared', 'brand', 'editgoo-icon.png');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, '_shared', 'catalog.json'), 'utf8')).extensions;
const wanted = process.argv.slice(2);
const entries = wanted.length ? catalog.filter((e) => wanted.some((w) => e.folder.startsWith(`${w.padStart(2, '0')}-`) || e.folder === w)) : catalog;

const CORAL = '#f04457';
const CORAL_DARK = '#d52e43';

function glyphInner(name) {
  const svg = fs.readFileSync(path.join(LUCIDE, `${name}.svg`), 'utf8');
  return svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
}

const grad = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${CORAL}"/><stop offset="1" stop-color="${CORAL_DARK}"/></linearGradient></defs>`;
const glyphGroup = (inner, x, y, size, stroke) => `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="#ffffff" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;

/** Toolbar tile: coral rounded square + white glyph. */
function tileSvg(inner, size) {
  const pad = size <= 16 ? 2 : 5;
  const stroke = size <= 16 ? 2.7 : 2.3;
  const radius = size * 0.22;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${grad}<rect width="${size}" height="${size}" rx="${radius}" fill="url(#g)"/>${glyphGroup(inner, pad, pad, size - pad * 2, stroke)}</svg>`;
}

/** Badge for the 48/128 icons, drawn on a 512 canvas: white ring, coral disc, white glyph. */
function badgeSvg(inner, stroke) {
  const cx = 384, cy = 384, r = 112;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${grad}<circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="#ffffff"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g)"/>${glyphGroup(inner, cx - 66, cy - 66, 132, stroke)}</svg>`;
}

async function brandIcon(inner, size) {
  // The logo keeps its own aspect ratio (325x256) and colours; it is only scaled down.
  const logo = await sharp(LOGO).resize({ width: 330, height: 260, fit: 'inside', kernel: 'lanczos3' }).png().toBuffer();
  const meta = await sharp(logo).metadata();
  const canvas = sharp({ create: { width: 512, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  const badge = Buffer.from(badgeSvg(inner, size <= 48 ? 2.9 : 2.3));
  const composed = await canvas.composite([
    { input: logo, left: 8, top: Math.round(16 + (260 - meta.height) / 2) },
    { input: badge, left: 0, top: 0 },
  ]).png().toBuffer();
  return sharp(composed).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
}

const previews = [];
for (const entry of entries) {
  const dir = path.join(ROOT, entry.folder, 'icons');
  fs.mkdirSync(dir, { recursive: true });
  const inner = glyphInner(entry.glyph);
  for (const size of [16, 32]) {
    await sharp(Buffer.from(tileSvg(inner, size))).png({ compressionLevel: 9 }).toFile(path.join(dir, `icon${size}.png`));
  }
  for (const size of [48, 128]) {
    fs.writeFileSync(path.join(dir, `icon${size}.png`), await brandIcon(inner, size));
  }
  previews.push({ entry, file: path.join(dir, 'icon128.png') });
  process.stdout.write(`${entry.folder} `);
}
console.log(`\nIcons written for ${entries.length} extension(s).`);

// Preview sheet: 10 per row, each 128 icon plus its 32 and 16 tiles below.
const cols = 10, cell = 150, rows = Math.ceil(previews.length / cols);
const composites = [];
for (const [i, p] of previews.entries()) {
  const x = (i % cols) * cell + 11, y = Math.floor(i / cols) * (cell + 40) + 8;
  composites.push({ input: p.file, left: x, top: y });
  composites.push({ input: path.join(path.dirname(p.file), 'icon32.png'), left: x + 20, top: y + 134 });
  composites.push({ input: path.join(path.dirname(p.file), 'icon16.png'), left: x + 70, top: y + 142 });
}
await sharp({ create: { width: cols * cell + 10, height: rows * (cell + 40) + 10, channels: 4, background: '#ffffff' } })
  .composite(composites).png().toFile(path.join(ROOT, '_shared', 'brand', 'icons-preview.png'));
console.log('Preview: _shared/brand/icons-preview.png');
