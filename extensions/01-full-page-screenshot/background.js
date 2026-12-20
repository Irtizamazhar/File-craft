'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
// Editgoo Screenshot service worker: visible / area / full-page capture, stitching on an OffscreenCanvas, hand-off to
// the editor through IndexedDB. Works only on the tab you invoked it on (activeTab: toolbar click or shortcut).
importScripts('js/idb.js');

const PART_MAX = 16384; // longest image part in device pixels (browser canvas limits)
const MAX_PARTS = 3; // full-page captures stop after 3 parts (49,152 device pixels)
const CAPTURE_GAP = 600; // Chrome allows about 2 captureVisibleTab calls per second
let lastCapture = 0;
let busy = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function captureBlob(windowId) {
  const wait = lastCapture + CAPTURE_GAP - Date.now();
  if (wait > 0) await sleep(wait);
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  lastCapture = Date.now();
  return (await fetch(dataUrl)).blob();
}

async function badge(tabId, text, title) {
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: text === '!' ? '#c8283c' : '#f04457' });
    await chrome.action.setBadgeText({ tabId, text });
    if (title) await chrome.action.setTitle({ tabId, title });
  } catch { /* tab closed */ }
}

async function saveAndOpen(tab, parts, meta) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await EGShots.put({ id, parts, ...meta, title: tab.title || '', url: tab.url || '', createdAt: Date.now() });
  EGShots.cleanup(id).catch(() => {});
  const props = { url: chrome.runtime.getURL(`pages/editor.html?id=${id}`) };
  if (tab.id >= 0) Object.assign(props, { index: tab.index + 1, openerTabId: tab.id, windowId: tab.windowId });
  await chrome.tabs.create(props);
  return id;
}

const toPng = (canvas) => canvas.convertToBlob({ type: 'image/png' });

// ---------------------------------------------------------------- visible part
async function captureVisible(tab) {
  // The page's own CSS width gives the device-pixel scale (screen density and zoom); fall back to the tab width.
  const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => window.innerWidth }).catch(() => []);
  const blob = await captureBlob(tab.windowId);
  const bmp = await createImageBitmap(blob);
  const cssWidth = res?.result || tab.width;
  const scale = cssWidth ? bmp.width / cssWidth : 1;
  const part = { blob, width: bmp.width, height: bmp.height };
  bmp.close();
  return saveAndOpen(tab, [part], { mode: 'visible', scale });
}

// ---------------------------------------------------------------- selected area
async function captureArea(tab, rect, viewport) {
  const blob = await captureBlob(tab.windowId);
  const bmp = await createImageBitmap(blob);
  const k = bmp.width / (viewport?.width || tab.width || bmp.width);
  const sx = Math.max(0, Math.round(rect.x * k));
  const sy = Math.max(0, Math.round(rect.y * k));
  const sw = Math.max(1, Math.min(bmp.width - sx, Math.round(rect.width * k)));
  const sh = Math.max(1, Math.min(bmp.height - sy, Math.round(rect.height * k)));
  const canvas = new OffscreenCanvas(sw, sh);
  canvas.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, sw, sh);
  bmp.close();
  return saveAndOpen(tab, [{ blob: await toPng(canvas), width: sw, height: sh }], { mode: 'area', scale: k });
}

// ---------------------------------------------------------------- full page
async function captureFull(tab) {
  const tabId = tab.id;
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content/fullpage.js'] });
  const call = async (name, ...args) => {
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: (n, a) => window.__egShot[n](...a), args: [name, args] });
    return res?.result;
  };
  const parts = [];
  let scale = 1;
  const notes = [];
  try {
    const info = await call('prepare');
    const vh = Math.max(1, info.height);
    let total = info.total;
    const maxCss = Math.floor((PART_MAX * MAX_PARTS) / (info.dpr || 1));
    if (total > maxCss) { total = maxCss; notes.push(`The page is very long: only the top ${maxCss.toLocaleString('en-US')} pixels were captured.`); }
    const positions = [];
    for (let y = 0; ; y += vh) {
      const p = Math.max(0, Math.min(y, total - vh));
      if (!positions.includes(p)) positions.push(p);
      if (y + vh >= total) break;
    }

    let k = 1;
    let width = 0;
    let deviceH = 0;
    let bottom = 0;
    let lastY = -1;
    const canvases = []; // index → { canvas, ctx } while in use
    const finalize = async (p, height) => {
      const c = canvases[p];
      if (!c || parts[p]) return;
      let canvas = c.canvas;
      if (height < canvas.height) {
        const crop = new OffscreenCanvas(canvas.width, height);
        crop.getContext('2d').drawImage(canvas, 0, 0);
        canvas = crop;
      }
      parts[p] = { blob: await toPng(canvas), width: canvas.width, height: canvas.height };
      canvases[p] = null;
    };

    for (let i = 0; i < positions.length; i++) {
      const y = await call('scrollTo', positions[i]);
      if (y <= lastY) { notes.push('Part of this page scrolls inside a box and could not be captured.'); break; }
      lastY = y;
      if (i === 1) await call('hideFixed');
      const bmp = await createImageBitmap(await captureBlob(tab.windowId));
      if (i === 0) {
        k = bmp.width / info.width;
        scale = k;
        width = bmp.width;
        deviceH = Math.min(Math.round(total * k), PART_MAX * MAX_PARTS);
      }
      const dy = Math.round(y * k);
      const end = Math.min(dy + bmp.height, deviceH);
      bottom = Math.max(bottom, end);
      for (let p = Math.floor(dy / PART_MAX); p * PART_MAX < end; p++) {
        if (!canvases[p] && !parts[p]) {
          const h = Math.min(PART_MAX, deviceH - p * PART_MAX);
          const canvas = new OffscreenCanvas(width, h);
          canvases[p] = { canvas, ctx: canvas.getContext('2d') };
        }
        canvases[p]?.ctx.drawImage(bmp, 0, dy - p * PART_MAX);
      }
      bmp.close();
      // Frames go down the page, so parts above the current frame are complete.
      for (let p = 0; (p + 1) * PART_MAX <= dy; p++) await finalize(p, PART_MAX);
      await badge(tabId, `${Math.round(((i + 1) / positions.length) * 100)}%`);
    }
    const finalH = bottom;
    for (let p = 0; p * PART_MAX < finalH; p++) await finalize(p, Math.min(PART_MAX, finalH - p * PART_MAX));
  } finally {
    await call('restore').catch(() => {});
  }
  if (!parts.length) throw new Error('Nothing was captured.');
  if (parts.length > 1) notes.push(`The screenshot is split into ${parts.length} images because it is taller than ${PART_MAX} pixels.`);
  return saveAndOpen(tab, parts.filter(Boolean), { mode: 'full', scale, notes });
}

// ---------------------------------------------------------------- entry points
async function startCapture(mode, tab) {
  if (!tab?.id) throw new Error('No tab');
  if (mode === 'area') {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/area.js'] });
    return 'area-overlay';
  }
  if (busy) return 'busy';
  busy = true;
  try {
    await badge(tab.id, '…');
    const id = mode === 'full' ? await captureFull(tab) : await captureVisible(tab);
    await badge(tab.id, '');
    return id;
  } catch (err) {
    console.warn('Editgoo Screenshot:', err);
    await badge(tab.id, '!', `Capture failed: ${err.message || err}`);
    setTimeout(() => badge(tab.id, '', 'Editgoo Screenshot'), 6000);
    throw err;
  } finally {
    busy = false;
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.cmd === 'capture' && msg.tab) {
    startCapture(msg.mode, msg.tab).then((r) => sendResponse({ ok: true, result: r }), (err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }
  if (msg?.cmd === 'area-selected' && sender.tab && msg.rect) {
    busy = true;
    captureArea(sender.tab, msg.rect, msg.viewport)
      .catch((err) => { console.warn('Editgoo Screenshot:', err); badge(sender.tab.id, '!', `Capture failed: ${err.message || err}`); })
      .finally(() => { busy = false; });
  }
  return false;
});

chrome.commands.onCommand.addListener((command, tab) => {
  const mode = { 'capture-visible': 'visible', 'capture-area': 'area', 'capture-full': 'full' }[command];
  if (mode && tab) startCapture(mode, tab).catch(() => {});
});

self.startCapture = startCapture; // for tests
