'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
/* Link Preview service worker: fetches link targets for the hover cards.
   - Never as the logged-in user: credentials 'omit' (no cookies sent or stored), so hovering "log out" or "delete"
     links cannot change anything on that site. Only GET/HEAD requests, 8 s timeout, at most 512 KB of HTML read.
   - HEAD first to learn the final URL, status and type without downloading big files (PDF, video, zip...).
   - Images are passed to the page as data URLs (page CSP may block remote images); max 1.5 MB.
   - Results are kept in a small in-memory cache (LRU, 10 minutes). Nothing is stored on disk or sent anywhere else. */
importScripts('js/site-access.js', 'js/meta-parser.js');

SiteAccess.keepInSync([{ id: 'link-preview', js: ['content/preview.js'], runAt: 'document_idle' }]);

const TIMEOUT = 8000;
const MAX_HTML = 512 * 1024;
const MAX_IMAGE = 1.5 * 1024 * 1024;
const CACHE_MAX = 80;
const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map();

const STATUS_TEXT = { 400: 'Bad request', 401: 'Login required', 403: 'Forbidden', 404: 'Not found', 410: 'Gone', 429: 'Too many requests', 500: 'Server error', 502: 'Bad gateway', 503: 'Unavailable', 504: 'Gateway timeout' };

function cacheGet(url) {
  const hit = cache.get(url);
  if (!hit || Date.now() - hit.at > CACHE_TTL) { cache.delete(url); return null; }
  cache.delete(url);
  cache.set(url, hit); // most recently used last
  return hit.value;
}
function cacheSet(url, value) {
  cache.set(url, { at: Date.now(), value });
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
}

function request(url, method) {
  return fetch(url, { method, credentials: 'omit', redirect: 'follow', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(TIMEOUT) });
}

async function readLimited(response, limit) {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const parts = [];
  let size = 0;
  while (size < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {});
  const out = new Uint8Array(Math.min(size, limit));
  let offset = 0;
  for (const p of parts) { const take = Math.min(p.length, out.length - offset); out.set(p.subarray(0, take), offset); offset += take; if (offset >= out.length) break; }
  return out;
}

async function toDataUrl(response, type) {
  const bytes = await readLimited(response, MAX_IMAGE + 1);
  if (bytes.length > MAX_IMAGE) return '';
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(binary)}`;
}

async function fetchImage(url) {
  try {
    if (!/^https?:/i.test(url)) return '';
    const res = await request(url, 'GET');
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!res.ok || !/^image\/(png|jpe?g|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon)$/.test(type)) { res.body?.cancel().catch(() => {}); return ''; }
    const length = Number(res.headers.get('content-length') || 0);
    if (length > MAX_IMAGE) { res.body?.cancel().catch(() => {}); return ''; }
    return await toDataUrl(res, type);
  } catch { return ''; }
}

const kindOf = (type) => (!type || /html|xhtml/.test(type) ? 'html' : /^image\//.test(type) ? 'image' : /pdf/.test(type) ? 'pdf' : /^video\//.test(type) ? 'video' : /^audio\//.test(type) ? 'audio' : /^text\/plain/.test(type) ? 'text' : 'file');

async function preview(url, { images = true } = {}) {
  let u;
  try { u = new URL(url); } catch { return { url, error: 'invalid' }; }
  if (!/^https?:$/.test(u.protocol)) return { url, error: 'invalid' };
  u.hash = '';
  const key = `${u.href}|${images ? 1 : 0}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  const result = { url: u.href, finalUrl: u.href, status: 0, ok: false, redirected: false, contentType: '', kind: 'html', size: 0 };
  let res = null;
  let isGet = false;
  try {
    res = await request(u.href, 'HEAD');
    if ([405, 501].includes(res.status) || (res.status === 403 && !res.headers.get('content-type'))) res = null; // HEAD not supported
  } catch (err) {
    if (err?.name === 'TimeoutError') return { ...result, error: 'timeout' };
    res = null;
  }
  try {
    if (!res) { res = await request(u.href, 'GET'); isGet = true; }
  } catch (err) {
    const granted = await SiteAccess.has(u.href).catch(() => false);
    return { ...result, error: err?.name === 'TimeoutError' ? 'timeout' : granted ? 'network' : 'no-access' };
  }
  result.status = res.status;
  result.ok = res.ok;
  result.statusText = STATUS_TEXT[res.status] || '';
  result.finalUrl = res.url || u.href;
  result.redirected = result.finalUrl !== u.href;
  result.contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  result.size = Number(res.headers.get('content-length') || 0);
  result.kind = kindOf(result.contentType);

  if (result.kind === 'html' && res.ok) {
    try {
      const get = isGet ? res : await request(result.finalUrl, 'GET');
      const bytes = await readLimited(get, MAX_HTML);
      const head = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
      let text;
      try { text = new TextDecoder(LinkMeta.charsetOf(get.headers.get('content-type'), head)).decode(bytes); } catch { text = new TextDecoder().decode(bytes); }
      Object.assign(result, LinkMeta.parseHtmlMeta(text, get.url || result.finalUrl));
      if (images && result.image) result.imageData = await fetchImage(result.image);
    } catch (err) {
      result.error = err?.name === 'TimeoutError' ? 'timeout' : 'network';
    }
  } else if (result.kind === 'image' && res.ok && images && (!result.size || result.size <= MAX_IMAGE)) {
    if (isGet) res.body?.cancel().catch(() => {});
    result.imageData = await fetchImage(result.finalUrl);
  } else if (isGet) {
    res.body?.cancel().catch(() => {}); // files, PDFs, error pages: headers are enough
  }
  cacheSet(key, result);
  return result;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'lp-preview') return false;
  preview(String(message.url || ''), { images: message.images !== false }).then(sendResponse, () => sendResponse({ url: message.url, error: 'network' }));
  return true;
});

/** After access is granted, start the content script in open tabs of those sites. */
chrome.permissions.onAdded.addListener(async ({ origins = [] }) => {
  if (!origins.length) return;
  const patterns = origins.includes('<all_urls>') ? ['http://*/*', 'https://*/*'] : origins;
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: patterns }); } catch { return; }
  for (const tab of tabs) chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/preview.js'] }).catch(() => {});
});

self.linkPreview = preview; // for tests
