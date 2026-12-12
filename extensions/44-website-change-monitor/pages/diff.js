'use strict';
/* Change viewer: shows the saved changes of one watch as a word or line diff (jsdiff). Page text is only ever added as text nodes. */
const $ = (sel) => document.querySelector(sel);
const el = EG.el;
const id = new URLSearchParams(location.search).get('id') || '';
const state = { watch: null, t: Number(new URLSearchParams(location.search).get('t')) || 0, mode: 'words', full: false };
const KEEP_CHARS = 160;
const KEEP_LINES = 2;
const nf = new Intl.NumberFormat();

/** Diff two texts. Returns { parts, mode, note } – parts is null when the texts are too different to compare in time. */
function computeDiff(oldText, newText, mode) {
  const opts = { timeout: 1500 };
  if (mode === 'words') {
    const parts = Diff.diffWords(oldText, newText, opts);
    if (parts) return { parts, mode };
  }
  const parts = Diff.diffLines(oldText, newText, opts);
  if (parts) return { parts, mode: 'lines', note: mode === 'words' ? 'Too many differences to compare word by word, so lines are shown.' : '' };
  return { parts: null, mode, note: 'Too many differences to compare in detail. The old and new text are shown in full.' };
}

const wordCount = (s) => (s.match(/\S+/g) || []).length;
const lineCount = (s) => s.split('\n').filter((l, i, a) => l !== '' || i < a.length - 1).length;

/** Shorten long unchanged parts so the change stays visible. */
function unchangedNode(value, isFirst, isLast, mode) {
  if (state.full) return document.createTextNode(value);
  if (mode === 'lines') {
    const lines = value.replace(/\n$/, '').split('\n');
    if (lines.length <= KEEP_LINES * 2 + 2) return document.createTextNode(value);
    const head = isFirst ? [] : lines.slice(0, KEEP_LINES);
    const tail = isLast ? [] : lines.slice(-KEEP_LINES);
    const skipped = lines.length - head.length - tail.length;
    return el('span', {}, head.length ? `${head.join('\n')}\n` : '', el('span', { class: 'skip' }, `… ${nf.format(skipped)} unchanged line${skipped === 1 ? '' : 's'} …`), tail.length ? `${tail.join('\n')}\n` : '');
  }
  if (value.length <= KEEP_CHARS * 2 + 80) return document.createTextNode(value);
  const head = isFirst ? '' : value.slice(0, KEEP_CHARS);
  const tail = isLast ? '' : value.slice(-KEEP_CHARS);
  const skipped = value.length - head.length - tail.length;
  return el('span', {}, head, el('span', { class: 'skip' }, `… ${nf.format(skipped)} unchanged characters …`), tail);
}

function renderDiff() {
  const w = state.watch;
  const history = w.history || [];
  const change = history.find((c) => c.t === state.t) || history[history.length - 1];
  const box = $('#diff');
  if (!change) { box.replaceChildren(); return; }
  state.t = change.t;
  const { parts, mode, note } = computeDiff(change.old || '', change.new || '', state.mode);
  $('#diff-note').hidden = !note;
  $('#diff-note').textContent = note || '';
  box.className = `diff ${mode}`;
  const when = history.indexOf(change) > 0 ? `Compared with the version seen on ${EG.fmtDate(history[history.indexOf(change) - 1].t)}` : 'Compared with the earlier snapshot';
  $('#diff-when').textContent = `Change found on ${EG.fmtDate(change.t)}. ${when}.`;
  if (!parts) {
    box.replaceChildren(el('del', {}, change.old || ''), '\n', el('ins', {}, change.new || ''));
    $('#diff-stats').textContent = '';
    return;
  }
  const count = mode === 'lines' ? lineCount : wordCount;
  let added = 0;
  let removed = 0;
  const frag = document.createDocumentFragment();
  parts.forEach((p, i) => {
    if (p.added) { added += count(p.value); frag.append(el('ins', {}, p.value)); }
    else if (p.removed) { removed += count(p.value); frag.append(el('del', {}, p.value)); }
    else frag.append(unchangedNode(p.value, i === 0, i === parts.length - 1, mode));
  });
  box.replaceChildren(frag);
  const unit = mode === 'lines' ? 'line' : 'word';
  $('#diff-stats').textContent = `${nf.format(added)} ${unit}${added === 1 ? '' : 's'} added · ${nf.format(removed)} removed`;
}

function renderChanges() {
  const history = [...(state.watch.history || [])].reverse(); // newest first
  $('#changes').replaceChildren(...history.map((c, i) => {
    const b = el('button', { class: 'change-item', type: 'button', 'aria-current': String(c.t === state.t), dataset: { t: String(c.t) } },
      el('b', {}, EG.fmtDate(c.t)),
      el('span', {}, i === 0 ? 'Latest change' : `${nf.format((c.old || '').length)} → ${nf.format((c.new || '').length)} characters`));
    b.addEventListener('click', () => { state.t = c.t; renderChanges(); renderDiff(); });
    return b;
  }));
}

function render() {
  const w = state.watch;
  $('#head').hidden = false;
  $('#w-title').textContent = w.title;
  $('#w-url').textContent = w.url;
  $('#w-url').href = w.url;
  $('#open').href = w.url;
  $('#w-what').textContent = w.selector ? `Section: ${w.sectionLabel || w.selector}` : 'Whole page';
  $('#w-what').title = w.selector || '';
  $('#w-status').textContent = `${w.lastCheck ? `Last checked ${EG.fmtDate(w.lastCheck)}. ` : ''}${w.statusText ? `${w.statusText.replace(/\.?$/, '.')} ` : ''}Checks every ${Monitor.INTERVALS[w.intervalMin] || `${w.intervalMin} minutes`}.`;
  const history = w.history || [];
  $('#layout').hidden = !history.length;
  $('#none').hidden = !!history.length;
  if (!history.length) {
    $('#none').textContent = w.snapshot
      ? `No changes found yet. The first snapshot was saved on ${EG.fmtDate(w.snapshot.t)}.`
      : 'No snapshot yet. The first check saves one; changes appear here after that.';
    return;
  }
  if (!history.some((c) => c.t === state.t)) state.t = history[history.length - 1].t;
  renderChanges();
  renderDiff();
}

function markSeen() {
  if (state.watch && state.watch.unseen && document.visibilityState === 'visible') chrome.runtime.sendMessage({ type: 'seen', id });
}

async function load() {
  const watches = (await chrome.storage.local.get('watches')).watches || [];
  state.watch = watches.find((w) => w.id === id) || null;
  if (!state.watch) {
    $('#head').hidden = true;
    $('#layout').hidden = true;
    $('#none').hidden = true;
    $('#fatal').hidden = false;
    $('#fatal').textContent = 'This watch no longer exists. It may have been removed from the Change Monitor list.';
    return;
  }
  render();
  markSeen();
}

function setMode(mode) {
  state.mode = mode;
  $('#mode-words').setAttribute('aria-selected', String(mode === 'words'));
  $('#mode-lines').setAttribute('aria-selected', String(mode === 'lines'));
  if (state.watch) renderDiff();
}

$('#mode-words').addEventListener('click', () => setMode('words'));
$('#mode-lines').addEventListener('click', () => setMode('lines'));
$('#full').addEventListener('change', (e) => { state.full = e.target.checked; if (state.watch) renderDiff(); });
$('#check').addEventListener('click', async () => {
  const btn = $('#check');
  btn.disabled = true;
  btn.textContent = 'Checking…';
  try {
    const res = await chrome.runtime.sendMessage({ type: 'check', id });
    if (!res || res.error) EG.toast(`Check failed: ${res ? res.error : 'watch not found'}`, 'error', 3500);
    else EG.toast(res.status === 'changed' ? 'Change found' : res.statusText || 'Checked', res.status === 'error' || res.status === 'empty' || res.status === 'no-access' ? 'error' : 'ok', 3000);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Check now';
  }
});
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.watches) load(); });
document.addEventListener('visibilitychange', markSeen);
load();
