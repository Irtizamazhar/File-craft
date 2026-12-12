'use strict';
/* Price Tracker popup: detect the price on the current page (activeTab), track it, list tracked products. */
const P = self.PriceTools;
const $ = (sel) => document.querySelector(sel);
const el = EG.el;
const METHOD_LABEL = { jsonld: 'From structured data', microdata: 'From page markup', meta: 'From page meta tags', visible: 'From price text', selector: 'Picked on the page' };
const ICON = {
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
};
const state = { tab: null, found: null, items: [] };
const originPattern = (url) => { const u = new URL(url); return `${u.protocol}//${u.hostname}/*`; };
const sameUrl = (a, b) => String(a).split('#')[0] === String(b).split('#')[0];

function status(text, kind = '') {
  const box = $('#status');
  box.className = `eg-notice${kind ? ` eg-notice-${kind}` : ''}`;
  box.textContent = text;
  box.hidden = !text;
}

// ---------------------------------------------------------------- this page
async function detect() {
  const tab = state.tab;
  if (!tab || !EG.canScript(tab.url) || !/^https?:/i.test(tab.url)) {
    status('Open a product page on a website to track its price.', '');
    return;
  }
  let page = null;
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['js/price.js', 'content/detect.js'] });
    page = res && res.result;
  } catch (err) {
    status(`Could not read this page: ${err.message || err}`, 'error');
    return;
  }
  if (!page) return;
  const { picks = {} } = await chrome.storage.session.get('picks');
  const pick = picks[tab.id];
  const found = { url: page.url, title: page.title || tab.title || page.url, price: null, currency: '', method: '', selector: '' };
  if (pick && sameUrl(pick.url, page.url)) Object.assign(found, { price: pick.price, currency: pick.currency, method: 'selector', selector: pick.selector });
  else if (page.result) Object.assign(found, { price: page.result.price, currency: page.result.currency, method: page.result.method });
  state.found = found;
  renderHere();
}

function renderHere() {
  const f = state.found;
  if (!f) return;
  const tracked = state.items.find((i) => sameUrl(i.url, f.url));
  $('#here').hidden = false;
  $('#here-title').textContent = f.title;
  $('#here-price').textContent = f.price ? P.formatMoney(f.price, f.currency) : 'No price found';
  $('#here-price').classList.toggle('none', !f.price);
  $('#method').textContent = f.price ? METHOD_LABEL[f.method] || '' : 'Not detected';
  $('#method').hidden = false;
  const note = $('#here-note');
  if (!f.price) { note.textContent = 'The price could not be found automatically. Click "Pick price" and then click the price on the page.'; note.hidden = false; }
  else if (tracked) { note.textContent = 'You are already tracking this product. Tracking again updates its settings.'; note.hidden = false; }
  else note.hidden = true;
  $('#track').disabled = !f.price;
  $('#track').textContent = tracked ? 'Update tracking' : 'Track price';
  if (tracked && !state.prefilled) {
    state.prefilled = true; // fill the form once with the saved settings, then leave the user's edits alone
    if (tracked.target) $('#target').value = String(tracked.target);
    $('#interval').value = String(tracked.intervalHours || 12);
  }
}

$('#track').addEventListener('click', () => {
  const f = state.found;
  if (!f || !f.price) return;
  const targetText = $('#target').value.trim();
  const target = targetText ? P.parsePrice(targetText) : null;
  if (targetText && !target) { EG.toast('Enter the target as a number, e.g. 39.99', 'error'); return; }
  const item = { ...f, target: target ? target.amount : null, intervalHours: Number($('#interval').value) };
  // Save through the worker first (it outlives the popup), then ask for access to this site.
  // Both calls start synchronously inside the click, so the permission request keeps the user gesture.
  const saved = chrome.runtime.sendMessage({ type: 'track', item });
  chrome.permissions.request({ origins: [originPattern(f.url)] }).then(async (granted) => {
    await saved;
    EG.toast(granted ? `Tracking. Checks every ${item.intervalHours} hours.` : 'Saved. Automatic checks need access to this site.', granted ? 'ok' : 'info', 3000);
    await loadItems();
  });
});

$('#pick').addEventListener('click', async () => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: state.tab.id }, files: ['js/price.js', 'content/picker.js'] });
    window.close(); // let the user click on the page; reopen the popup afterwards to save
  } catch (err) {
    status(`Could not start picking on this page: ${err.message || err}`, 'error');
  }
});

// ---------------------------------------------------------------- tracked list
function sparkline(history) {
  const canvas = el('canvas', { class: 'spark', width: 84, height: 28, 'aria-hidden': 'true' });
  const pts = (history || []).slice(-40);
  if (pts.length < 2) return canvas;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = 84 * dpr;
  canvas.height = 28 * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const prices = pts.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const y = (v) => (max === min ? 14 : 24 - ((v - min) / (max - min)) * 20);
  ctx.strokeStyle = prices[prices.length - 1] <= prices[0] ? '#16813b' : '#f04457';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  pts.forEach((p, i) => { const x = 2 + (i * 80) / (pts.length - 1); if (i) ctx.lineTo(x, y(p.price)); else ctx.moveTo(x, y(p.price)); });
  ctx.stroke();
  return canvas;
}

function iconButton(kind, label, onClick) {
  const b = el('button', { class: `eg-icon-btn ${kind}`, type: 'button', title: label, 'aria-label': label });
  b.innerHTML = ICON[kind]; // static, trusted SVG
  b.addEventListener('click', onClick);
  return b;
}

function itemNode(item) {
  const change = P.changePct(item.history);
  const money = (v) => P.formatMoney(v, item.currency);
  const changeNode = change == null ? null : el('span', { class: `change ${change < 0 ? 'down' : change > 0 ? 'up' : ''}` }, `${change > 0 ? '+' : ''}${change.toFixed(1)}%`);
  const statusText = item.status === 'ok' || item.status === 'new'
    ? `Checked ${item.lastCheck ? EG.fmtDate(item.lastCheck) : 'never'} · every ${item.intervalHours} h`
    : item.statusText;
  const statusNode = el('div', { class: `item-status ${item.status}` }, statusText);
  if (item.status === 'no-access') {
    const allow = el('button', { class: 'eg-btn eg-btn-sm', type: 'button' }, 'Allow checks');
    allow.addEventListener('click', () => {
      chrome.permissions.request({ origins: [originPattern(item.url)] }).then((ok) => { if (ok) EG.toast('Allowed. Checking now…', 'ok'); });
    });
    statusNode.append(' ', allow);
  }
  return el('div', { class: `item status-${item.status}`, dataset: { id: item.id } },
    el('div', { class: 'item-top' },
      el('a', { class: 'item-title', href: item.url, target: '_blank', rel: 'noopener noreferrer', title: item.title }, item.title),
      iconButton('refresh', 'Check now', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        const res = await chrome.runtime.sendMessage({ type: 'check', id: item.id });
        btn.disabled = false;
        if (res && res.status === 'ok') EG.toast(`Now ${money(res.current)}`, 'ok'); else if (res) EG.toast(res.statusText || 'Check failed', 'error', 3500);
      }),
      iconButton('trash', 'Stop tracking', async () => {
        const items = (await chrome.storage.local.get('items')).items || [];
        await chrome.storage.local.set({ items: items.filter((i) => i.id !== item.id) });
      })),
    el('div', { class: 'item-mid' },
      el('div', { class: 'prices' },
        el('b', { class: 'current' }, item.current != null ? money(item.current) : '–'), changeNode,
        el('span', { class: 'lowest' }, item.lowest != null ? `Lowest ${money(item.lowest)}` : ''),
        item.target ? el('span', { class: 'target' }, `Target ${money(item.target)}`) : null),
      sparkline(item.history)),
    statusNode);
}

async function loadItems() {
  state.items = (await chrome.storage.local.get('items')).items || [];
  const sorted = [...state.items].sort((a, b) => (b.added || 0) - (a.added || 0));
  $('#list').replaceChildren(...sorted.map(itemNode));
  $('#empty').hidden = sorted.length > 0;
  $('#list').hidden = !sorted.length;
  $('#count').textContent = sorted.length ? `(${sorted.length})` : '';
  renderHere();
}

chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.items) loadItems(); });

(async () => {
  state.tab = await EG.activeTab();
  await loadItems();
  await detect();
})();
