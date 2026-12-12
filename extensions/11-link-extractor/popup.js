'use strict';
/* Link Extractor popup: scans the current tab (activeTab) and lists its links. Nothing leaves the device. */
const { buildRows, countByType, filterRows, displayUrl, csvRows, TYPE_LABELS } = self.LinkTools;

const MAX_RENDER = 500;
const COPY_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';

const state = { pageUrl: '', rawLinks: [], rows: [], tab: 'all', query: '', truncated: false };
const $ = (sel) => document.querySelector(sel);

function showStatus(message, kind = '') {
  const box = $('#status');
  box.className = `eg-notice${kind ? ` eg-notice-${kind}` : ''}`;
  box.replaceChildren(...(Array.isArray(message) ? message : [message]));
  box.hidden = false;
}

function setLoading() {
  $('#results').hidden = true;
  const box = $('#status');
  box.className = 'loading';
  box.replaceChildren(EG.el('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Reading the links on this page…');
  box.hidden = false;
}

function friendlyError(err, url) {
  const text = String(err && err.message || err);
  if (/^file:/i.test(url || '') && /permission|access/i.test(text)) {
    return 'To read links on local files, open chrome://extensions, click Details under this extension and turn on "Allow access to file URLs".';
  }
  if (/Cannot access|cannot be scripted|extensions gallery|permission/i.test(text)) {
    return 'Chrome does not allow extensions to read this page. Try it on a normal website.';
  }
  return `Could not read this page: ${text}`;
}

async function extract() {
  const tab = await EG.activeTab();
  if (!tab || !EG.canScript(tab.url)) {
    $('#results').hidden = true;
    showStatus('Chrome does not allow extensions on this page (for example chrome:// pages, the Chrome Web Store or other extensions). Open a normal website and try again.', 'warn');
    return;
  }
  setLoading();
  const frames = $('#frames').checked;
  try {
    let results;
    try {
      results = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: frames }, files: ['content/collect-links.js'] });
    } catch (err) {
      if (!frames) throw err;
      // Some frames (other sites) are not accessible with activeTab: fall back to the main page only.
      results = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/collect-links.js'] });
    }
    const valid = (results || []).map((r) => r && r.result).filter(Boolean);
    const top = valid.find((r) => r.isTop) || valid[0];
    if (!top) throw new Error('the page did not answer (it may still be loading)');
    state.pageUrl = top.pageUrl || tab.url;
    state.rawLinks = valid.flatMap((r) => r.links || []);
    state.truncated = valid.some((r) => r.truncated);
    $('#status').hidden = true;
    rebuild();
  } catch (err) {
    showStatus(friendlyError(err, tab.url), 'error');
  }
}

function rebuild() {
  state.rows = buildRows(state.rawLinks, state.pageUrl, { dedupe: $('#dedupe').checked });
  const counts = countByType(state.rows);
  $('#results').hidden = false;
  $('#page-host').textContent = EG.hostname(state.pageUrl) || state.pageUrl;
  $('#page-host').title = state.pageUrl;
  $('#total-found').textContent = `${state.rawLinks.length} link${state.rawLinks.length === 1 ? '' : 's'} on page`;
  for (const key of ['all', 'internal', 'external', 'more']) $(`#count-${key}`).textContent = counts[key];
  const parts = [['email', 'email'], ['phone', 'phone'], ['anchor', 'same-page'], ['other', 'other']]
    .filter(([key]) => counts[key]).map(([key, label]) => `${counts[key]} ${label}`);
  const breakdown = $('#other-breakdown');
  breakdown.hidden = state.tab !== 'more' || !parts.length;
  breakdown.textContent = parts.join(' · ');
  render();
}

function visibleRows() { return filterRows(state.rows, state.tab, state.query); }

function rowNode(row) {
  const isWeb = /^https?:/i.test(row.url);
  const label = displayUrl(row.url);
  const urlNode = isWeb
    ? EG.el('a', { class: 'link-url', href: row.url, target: '_blank', rel: 'noopener noreferrer', title: row.url }, label)
    : EG.el('span', { class: 'link-url', title: row.url }, label);
  const meta = [row.text || '(no link text)'];
  if (row.count > 1) meta.push(`×${row.count}`);
  if (row.nofollow) meta.push('nofollow');
  if (row.frame) meta.push('in a frame');
  const badgeClass = row.type === 'internal' ? 'badge-internal' : row.type === 'external' ? 'badge-external' : 'eg-badge-muted';
  const copyBtn = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: 'Copy this link', 'aria-label': `Copy ${label}` });
  copyBtn.innerHTML = COPY_ICON; // static, trusted SVG markup
  copyBtn.addEventListener('click', async () => {
    const ok = await EG.copy(row.url);
    EG.toast(ok ? 'Link copied' : 'Could not copy', ok ? 'ok' : 'error');
  });
  return EG.el('div', { class: 'eg-list-item link-row', dataset: { type: row.type } },
    EG.el('div', { class: 'link-main' }, urlNode, EG.el('span', { class: 'link-meta', title: row.text }, meta.join(' · '))),
    EG.el('span', { class: `eg-badge ${badgeClass}` }, TYPE_LABELS[row.type] || row.type),
    copyBtn);
}

function render() {
  const rows = visibleRows();
  const list = $('#list');
  const note = $('#list-note');
  if (!state.rows.length) {
    list.replaceChildren(EG.el('div', { class: 'empty-filter' }, 'No links found on this page.'));
  } else if (!rows.length) {
    list.replaceChildren(EG.el('div', { class: 'empty-filter' }, state.query ? 'No links match your search.' : 'No links of this type.'));
  } else {
    list.replaceChildren(...rows.slice(0, MAX_RENDER).map(rowNode));
  }
  const notes = [];
  if (rows.length > MAX_RENDER) notes.push(`Showing the first ${MAX_RENDER} of ${rows.length} links. Copy and CSV include all of them.`);
  if (state.truncated) notes.push('This page has a very large number of links; only the first 20,000 were read.');
  note.textContent = notes.join(' ');
  note.hidden = !notes.length;
  const hasRows = rows.length > 0;
  $('#copy-shown').disabled = !hasRows;
  $('#csv').disabled = !hasRows;
  $('#copy-all').disabled = !state.rows.length;
}

async function copyRows(rows, what) {
  if (!rows.length) return;
  const ok = await EG.copy(rows.map((r) => r.url).join('\n'));
  EG.toast(ok ? `Copied ${rows.length} ${what}${rows.length === 1 ? '' : 's'}` : 'Could not copy to the clipboard', ok ? 'ok' : 'error');
}

function exportCsv() {
  const rows = visibleRows();
  if (!rows.length) return;
  const host = (EG.hostname(state.pageUrl) || 'page').replace(/[^a-z0-9.-]+/gi, '-');
  // The BOM lets spreadsheet apps detect UTF-8.
  EG.download(`links-${host}-${EG.today()}.csv`, `﻿${EG.toCsv(csvRows(rows))}\r\n`, 'text/csv;charset=utf-8');
  EG.toast(`Exported ${rows.length} link${rows.length === 1 ? '' : 's'}`, 'ok');
}

EG.tabs($('#type-tabs'), (name) => {
  state.tab = name;
  if (state.rows.length || state.rawLinks.length) rebuild();
}, document.createElement('div'));
$('#search').addEventListener('input', EG.debounce((e) => { state.query = e.target.value; render(); }, 120));
$('#dedupe').addEventListener('change', rebuild);
$('#frames').addEventListener('change', extract);
$('#extract').addEventListener('click', extract);
$('#copy-shown').addEventListener('click', () => copyRows(visibleRows(), 'link'));
$('#copy-all').addEventListener('click', () => copyRows(state.rows, 'link'));
$('#csv').addEventListener('click', exportCsv);

extract();
