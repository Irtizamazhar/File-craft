'use strict';
/* Broken Link Checker report: checks each collected link from this extension page.
   With host access for a site: fetch HEAD (GET fallback), credentials omitted, 15 s timeout, 6 at a time.
   Without access: a no-cors request only tells "reachable" vs network error (status hidden by Chrome). */
const L = self.LinkCheck;
const $ = (sel) => document.querySelector(sel);
const el = EG.el;
const CONCURRENCY = 6;
const TIMEOUT_MS = 15000;
const RETRY_WITH_GET = new Set([400, 403, 404, 405, 429, 501]); // some servers answer HEAD differently from GET
const ICONS = {
  recheck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
};

const state = { job: null, items: [], rows: new Map(), filter: 'all', query: '', running: 0, access: new Map() };

// ---------------------------------------------------------------- checking
async function hasAccess(url) {
  const pattern = L.originPattern(url);
  if (!state.access.has(pattern)) state.access.set(pattern, await chrome.permissions.contains({ origins: [pattern] }));
  return state.access.get(pattern);
}

const timedFetch = (url, init) => fetch(url, { credentials: 'omit', cache: 'no-store', redirect: 'follow', ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

async function checkItem(item) {
  const started = performance.now();
  item.state = 'checking';
  updateRow(item);
  try {
    if (await hasAccess(item.checkUrl)) {
      let res = await timedFetch(item.checkUrl, { method: 'HEAD' });
      if (RETRY_WITH_GET.has(res.status)) {
        res = await timedFetch(item.checkUrl, { method: 'GET' });
        res.body?.cancel().catch(() => {}); // only the status is needed
      }
      Object.assign(item, L.fromResponse(res.status, res.redirected, res.url, item.checkUrl), { limited: false });
    } else {
      await timedFetch(item.checkUrl, { method: 'GET', mode: 'no-cors' });
      Object.assign(item, { state: 'unknown', status: null, finalUrl: '', note: 'The server answered. Status code hidden: no access to this site.', limited: true });
    }
  } catch (err) {
    const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    Object.assign(item, {
      state: 'broken', status: null, finalUrl: '',
      note: timedOut ? `No answer within ${TIMEOUT_MS / 1000} seconds` : 'Network error: the server could not be reached',
      limited: !(await hasAccess(item.checkUrl).catch(() => false)),
    });
  }
  item.ms = Math.round(performance.now() - started);
  updateRow(item);
  updateSummary();
}

async function run(list) {
  const queue = list.filter((i) => i.state !== 'skipped');
  for (const item of queue) { item.state = 'pending'; item.status = null; item.note = ''; item.finalUrl = ''; item.ms = null; updateRow(item); }
  state.running++;
  updateSummary();
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    while (queue.length) await checkItem(queue.shift());
  }));
  state.running--;
  updateSummary();
}

// ---------------------------------------------------------------- rendering
function matches(item) {
  if (state.filter !== 'all' && item.state !== state.filter) return false;
  const q = state.query;
  return !q || item.url.toLowerCase().includes(q) || item.text.toLowerCase().includes(q) || (item.finalUrl || '').toLowerCase().includes(q);
}

function iconButton(kind, label, onClick) {
  const b = el('button', { class: 'eg-icon-btn', type: 'button', title: label, 'aria-label': label });
  b.innerHTML = ICONS[kind]; // static, trusted SVG
  b.addEventListener('click', onClick);
  return b;
}

function updateRow(item) {
  let tr = state.rows.get(item.id);
  if (!tr) {
    tr = el('tr', { dataset: { id: item.id } });
    state.rows.set(item.id, tr);
    $('#rows').append(tr);
  }
  tr.dataset.state = item.state;
  const isWeb = /^https?:/i.test(item.url);
  const label = `${L.LABELS[item.state] || item.state}${item.status ? ` ${item.status}` : ''}`;
  const details = [];
  if (item.note) details.push(el('span', { class: 'note' }, item.note));
  if (item.finalUrl) details.push(el('a', { class: 'final', href: item.finalUrl, target: '_blank', rel: 'noopener noreferrer' }, `→ ${item.finalUrl}`));
  const actions = el('div', { class: 'row-actions' });
  if (item.state !== 'skipped') {
    actions.append(iconButton('recheck', 'Check this link again', () => run([item])));
    if (isWeb) actions.append(iconButton('open', 'Open this link in a new tab', () => chrome.tabs.create({ url: item.url })));
  }
  tr.replaceChildren(
    el('td', {}, el('span', { class: `state state-${item.state}` }, label)),
    el('td', {},
      isWeb ? el('a', { class: 'url', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, item.url) : el('span', { class: 'url' }, item.url),
      el('span', { class: 'text' }, `${item.text || '(no text)'}${item.count > 1 ? ` · ${item.count}×` : ''}`, item.kind === 'image' ? el('span', { class: 'kind' }, 'image') : null)),
    el('td', {}, ...details),
    el('td', { class: 'ms' }, item.ms != null ? `${item.ms} ms` : ''),
    el('td', {}, actions));
  tr.hidden = !matches(item);
}

function applyFilter() {
  let shown = 0;
  for (const item of state.items) {
    const tr = state.rows.get(item.id);
    tr.hidden = !matches(item);
    if (!tr.hidden) shown++;
  }
  $('#empty').hidden = shown > 0;
}

function updateSummary() {
  const c = L.summarize(state.items);
  for (const key of ['broken', 'redirected', 'ok', 'unknown', 'skipped']) {
    $(`#n-${key}`).textContent = c[key];
    $(`#f-${key}`).textContent = c[key];
  }
  $('#f-all').textContent = c.all;
  const done = c.checked;
  const pct = c.toCheck ? Math.round((done / c.toCheck) * 100) : 100;
  $('#bar').style.width = `${pct}%`;
  $('#bar-wrap').setAttribute('aria-valuenow', String(pct));
  const finished = !state.running && !c.pending && !c.checking;
  $('.progress').classList.toggle('done', finished);
  $('#progress-text').textContent = finished
    ? `Done: ${c.toCheck} link${c.toCheck === 1 ? '' : 's'} checked, ${c.broken} broken`
    : `Checking ${done} of ${c.toCheck}…`;
  document.body.dataset.done = String(finished);
  for (const b of ['#recheck-broken', '#recheck-all']) $(b).disabled = !finished;
  $('#recheck-broken').disabled = !finished || !c.broken;
  $('#access').hidden = !state.items.some((i) => i.limited);
  if (finished) applyFilter();
}

// ---------------------------------------------------------------- access
async function grant(origins) {
  const granted = await chrome.permissions.request({ origins });
  if (!granted) { EG.toast('Not allowed. Statuses for those sites stay hidden.', 'info'); return; }
  state.access.clear();
  EG.toast('Access allowed. Checking those links again…', 'ok');
  await run(state.items.filter((i) => i.limited));
}

chrome.permissions.onAdded.addListener(() => state.access.clear());
chrome.permissions.onRemoved.addListener(() => state.access.clear());

// ---------------------------------------------------------------- exports
function fileBase() {
  const host = (EG.hostname(state.job.pageUrl) || 'page').replace(/[^a-z0-9.-]+/gi, '-');
  return `link-report-${host}-${EG.today()}`;
}

// ---------------------------------------------------------------- start
async function init() {
  const id = new URLSearchParams(location.search).get('job');
  const key = `job:${id}`;
  const job = id ? (await chrome.storage.session.get(key))[key] : null;
  if (!job) {
    const box = $('#fatal');
    box.textContent = 'This report is no longer available (reports are kept until the browser closes). Open the page again and click the Editgoo Link Checker icon to run a new check.';
    box.hidden = false;
    return;
  }
  state.job = job;
  state.items = L.prepare(job.links, job.pageUrl);
  document.title = `Link report – ${job.title || job.pageUrl}`;
  $('#page-title').textContent = job.title || EG.hostname(job.pageUrl);
  $('#page-url').textContent = job.pageUrl;
  $('#page-url').href = job.pageUrl;
  $('#summary').hidden = false;
  $('#results').hidden = false;
  for (const item of state.items) updateRow(item);
  const showFilter = EG.tabs($('#filters'), (name) => { state.filter = name; applyFilter(); }, document.createElement('div'));
  for (const b of document.querySelectorAll('.stats [data-filter]')) b.addEventListener('click', () => showFilter(b.dataset.filter));
  try { $('#allow-site').textContent = `Only ${new URL(job.pageUrl).hostname}`; } catch { $('#allow-site').hidden = true; }
  await run(state.items);
}

$('#search').addEventListener('input', EG.debounce((e) => { state.query = e.target.value.trim().toLowerCase(); applyFilter(); }, 150));
$('#recheck-broken').addEventListener('click', () => run(state.items.filter((i) => i.state === 'broken')));
$('#recheck-all').addEventListener('click', () => run(state.items));
$('#allow-all').addEventListener('click', () => grant(['<all_urls>']));
$('#allow-site').addEventListener('click', () => grant([L.originPattern(state.job.pageUrl)]));
$('#export-csv').addEventListener('click', () => EG.download(`${fileBase()}.csv`, `﻿${EG.toCsv(L.csvRows(state.items))}\r\n`, 'text/csv;charset=utf-8'));
$('#export-html').addEventListener('click', () => EG.download(`${fileBase()}.html`, L.htmlReport(state.job, state.items), 'text/html;charset=utf-8'));

init();
