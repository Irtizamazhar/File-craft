'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
// Editgoo Image to Text service worker: after you drag a box on the page (content/area.js), captures the visible tab,
// crops the box and hands the image to the OCR page through IndexedDB. activeTab: only the tab you clicked the icon on.
importScripts('js/idb.js');

async function badge(tabId, text, title) {
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#c8283c' });
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setTitle({ tabId, title: title || 'Editgoo OCR' });
  } catch { /* tab closed */ }
}

async function captureArea(tab, rect, viewport) {
  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  const bmp = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const k = bmp.width / (viewport?.width || tab.width || bmp.width);
  const sx = Math.max(0, Math.round(rect.x * k));
  const sy = Math.max(0, Math.round(rect.y * k));
  const sw = Math.max(1, Math.min(bmp.width - sx, Math.round(rect.width * k)));
  const sh = Math.max(1, Math.min(bmp.height - sy, Math.round(rect.height * k)));
  const canvas = new OffscreenCanvas(sw, sh);
  canvas.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, sw, sh);
  bmp.close();
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await EGImages.put({ id, blob, width: sw, height: sh, scale: k, title: tab.title || '', url: tab.url || '', createdAt: Date.now() });
  EGImages.cleanup(id).catch(() => {});
  const props = { url: chrome.runtime.getURL(`pages/ocr.html?id=${id}`) };
  if (tab.id >= 0) Object.assign(props, { index: tab.index + 1, openerTabId: tab.id, windowId: tab.windowId });
  await chrome.tabs.create(props);
  return id;
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.cmd === 'area-selected' && sender.tab && msg.rect) {
    captureArea(sender.tab, msg.rect, msg.viewport).catch((err) => {
      console.warn('Editgoo OCR:', err);
      badge(sender.tab.id, '!', `Capture failed: ${err.message || err}`);
      setTimeout(() => badge(sender.tab.id, '', ''), 6000);
    });
  }
  return false;
});
