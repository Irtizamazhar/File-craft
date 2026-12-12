'use strict';
/* Website Time Tracker popup: today's sites, a 7-day chart, daily limits and settings. Data stays on this device. */
const TU = self.TimeUtils;
const $ = (sel) => document.querySelector(sel);
const el = EG.el;
const TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
const data = { days: {}, limits: {}, settings: { retentionDays: 90, paused: false }, current: null, now: Date.now(), activeHost: '' };

async function load() {
  // Ask the worker to save the running session first, so today's numbers are up to date.
  await chrome.runtime.sendMessage({ type: 'flush' }).catch(() => {});
  const local = await chrome.storage.local.get(['days', 'limits', 'settings']);
  data.days = local.days || {};
  data.limits = local.limits || {};
  data.settings = { ...data.settings, ...(local.settings || {}) };
  data.current = (await chrome.storage.session.get('current')).current || null;
  data.now = Date.now();
  render();
}

/** Days including the unsaved part of the running session. */
function liveDays() {
  const days = JSON.parse(JSON.stringify(data.days));
  if (data.current && data.now > data.current.start) TU.addTime(days, data.current.host, data.current.start, data.now);
  return days;
}

function limitOf(host) {
  const site = Object.keys(data.limits).filter((s) => TU.matchesSite(host, s)).sort((a, b) => b.length - a.length)[0];
  return site ? { site, minutes: data.limits[site] } : null;
}

function siteRow(host, ms, max, extra) {
  const limit = limitOf(host);
  const ratio = limit ? Math.min(1, ms / (limit.minutes * 60000)) : max ? ms / max : 0;
  const over = limit && ms >= limit.minutes * 60000;
  return el('div', { class: `site-row${over ? ' over' : ''}`, dataset: { host } },
    el('span', { class: 'avatar', 'aria-hidden': 'true' }, host.replace(/^[^a-z0-9]+/i, '').charAt(0).toUpperCase() || '?'),
    el('div', { class: 'site-main' },
      el('div', { class: 'site-line' },
        el('span', { class: 'site-host eg-truncate', title: host }, host),
        el('span', { class: 'site-time' }, limit ? `${TU.fmt(ms)} / ${limit.minutes}m` : TU.fmt(ms))),
      el('div', { class: 'bar' }, el('span', { style: { width: `${Math.max(2, Math.round(ratio * 100))}%` } }))),
    extra || null);
}

function renderToday(days) {
  const key = TU.dayKey(data.now);
  const sites = TU.topSites(days, [key]);
  const total = TU.dayTotal(days, key);
  $('#today-total').textContent = TU.fmt(total);
  $('#today-sites').textContent = ` today on ${sites.length} site${sites.length === 1 ? '' : 's'}`;
  $('#now-tracking').textContent = data.current ? `Now: ${data.current.host}` : data.settings.paused ? 'Paused' : 'Not tracking';
  $('#paused-note').hidden = !data.settings.paused;
  const max = sites[0] ? sites[0].ms : 0;
  $('#today-list').replaceChildren(...(sites.length
    ? sites.slice(0, 30).map((s) => siteRow(s.host, s.ms, max))
    : [el('div', { class: 'eg-empty' }, 'No time recorded today yet. Browse a website and it will appear here.')]));
}

function drawChart(days, keys) {
  const canvas = $('#week-chart');
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 340;
  const h = 150;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  const totals = keys.map((k) => TU.dayTotal(days, k));
  const hourMs = 3600000;
  const top = Math.max(hourMs, Math.ceil(Math.max(...totals) / hourMs) * hourMs);
  const padL = 30, padB = 22, padT = 16;
  const chartH = h - padB - padT;
  ctx.font = '10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#586074';
  ctx.strokeStyle = '#efe7ec';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 2; i++) {
    const y = padT + chartH - (chartH * i) / 2;
    ctx.beginPath(); ctx.moveTo(padL, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke();
    const label = `${Math.round(((top / hourMs) * i) / 2 * 10) / 10}h`;
    ctx.textAlign = 'right'; ctx.fillText(label, padL - 5, y + 3);
  }
  const slot = (w - padL) / keys.length;
  const barW = Math.min(30, slot * 0.6);
  keys.forEach((key, i) => {
    const x = padL + slot * i + (slot - barW) / 2;
    const bh = totals[i] ? Math.max(2, (totals[i] / top) * chartH) : 0;
    const isToday = i === keys.length - 1;
    ctx.fillStyle = isToday ? '#f04457' : '#f7a9b2';
    if (bh) { ctx.beginPath(); ctx.roundRect(x, padT + chartH - bh, barW, bh, [4, 4, 0, 0]); ctx.fill(); }
    ctx.fillStyle = isToday ? '#11182e' : '#586074';
    ctx.textAlign = 'center';
    const d = new Date(`${key}T12:00:00`);
    ctx.fillText(d.toLocaleDateString('en-US', { weekday: 'short' }), x + barW / 2, h - 7);
    if (totals[i]) { ctx.fillStyle = '#11182e'; ctx.fillText(TU.fmt(totals[i]).replace(/ /, ''), x + barW / 2, padT + chartH - bh - 4); }
  });
  canvas.dataset.totals = totals.join(',');
}

function renderWeek(days) {
  const keys = TU.lastDays(7, data.now);
  const total = keys.reduce((a, k) => a + TU.dayTotal(days, k), 0);
  $('#week-total').textContent = TU.fmt(total);
  $('#week-avg').textContent = `Average ${TU.fmt(total / 7)} a day`;
  const sites = TU.topSites(days, keys);
  const max = sites[0] ? sites[0].ms : 0;
  $('#week-list').replaceChildren(...(sites.length
    ? sites.slice(0, 20).map((s) => {
      const row = siteRow(s.host, s.ms, max);
      row.querySelector('.site-time').textContent = TU.fmt(s.ms); // weekly totals, not today's limit
      row.querySelector('.bar span').style.width = `${Math.max(2, Math.round((s.ms / max) * 100))}%`;
      row.classList.remove('over');
      return row;
    })
    : [el('div', { class: 'eg-empty' }, 'No time recorded in the last 7 days.')]));
  if (!$('[data-panel="week"]').hidden) drawChart(days, keys);
}

function renderLimits(days) {
  const key = TU.dayKey(data.now);
  const sites = Object.keys(data.limits).sort();
  $('#limit-list').replaceChildren(...(sites.length
    ? sites.map((site) => {
      const used = TU.usedOn(days, site, key, null, data.now);
      const btn = el('button', { class: 'eg-icon-btn remove', type: 'button', title: `Remove the limit for ${site}`, 'aria-label': `Remove the limit for ${site}` });
      btn.innerHTML = TRASH; // static, trusted SVG
      btn.addEventListener('click', async () => {
        delete data.limits[site];
        await chrome.storage.local.set({ limits: data.limits });
        render();
      });
      const row = siteRow(site, used, 0, btn);
      row.classList.add('limit-row');
      return row;
    })
    : [el('div', { class: 'eg-empty' }, 'No daily limits yet.')]));
}

function render() {
  const days = liveDays();
  renderToday(days);
  renderWeek(days);
  renderLimits(days);
  $('#paused').checked = !!data.settings.paused;
  $('#retention').value = String(data.settings.retentionDays);
}

// ---------------------------------------------------------------- events
EG.tabs($('#tabs'), (name) => { if (name === 'week') { const days = liveDays(); drawChart(days, TU.lastDays(7, data.now)); } });

$('#limit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const site = TU.normalizeSite($('#limit-site').value);
  const minutes = Math.round(Number($('#limit-minutes').value));
  if (!site) { EG.toast('Enter a website such as youtube.com', 'error'); $('#limit-site').focus(); return; }
  if (!(minutes >= 1 && minutes <= 1440)) { EG.toast('Enter minutes between 1 and 1440', 'error'); $('#limit-minutes').focus(); return; }
  data.limits[site] = minutes;
  await chrome.storage.local.set({ limits: data.limits });
  $('#limit-minutes').value = '';
  EG.toast(`Limit set: ${minutes} min a day on ${site}`, 'ok');
  render();
});

$('#paused').addEventListener('change', async (e) => {
  data.settings.paused = e.target.checked;
  await chrome.storage.local.set({ settings: data.settings });
  if (data.settings.paused) data.current = null;
  render();
});
$('#retention').addEventListener('change', async (e) => {
  data.settings.retentionDays = Number(e.target.value);
  await chrome.storage.local.set({ settings: data.settings });
  EG.toast('Saved', 'ok');
});
$('#export').addEventListener('click', () => {
  EG.download(`website-time-${EG.today()}.csv`, `﻿${EG.toCsv(TU.csvRows(liveDays()))}\r\n`, 'text/csv;charset=utf-8');
});
let clearTimer = 0;
$('#clear').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  if (!clearTimer) {
    btn.textContent = 'Click again to delete';
    clearTimer = setTimeout(() => { clearTimer = 0; btn.textContent = 'Clear all data'; }, 3000);
    return;
  }
  clearTimeout(clearTimer);
  clearTimer = 0;
  btn.textContent = 'Clear all data';
  await chrome.storage.local.set({ days: {}, notified: {} });
  await chrome.storage.session.remove('current');
  data.days = {};
  data.current = null;
  EG.toast('All recorded time deleted', 'ok');
  render();
});

(async () => {
  const tab = await EG.activeTab().catch(() => null);
  data.activeHost = tab ? TU.hostOf(tab.url) : '';
  if (data.activeHost) $('#limit-site').value = data.activeHost;
  await load();
})();
