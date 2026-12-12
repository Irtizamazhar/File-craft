'use strict';
// Text Compare full page: two inputs, options, live diff, copy as unified diff or HTML.
// The last texts and options are kept in chrome.storage.local on this device (Clear removes them).

const $ = (id) => document.getElementById(id);
const left = $('left');
const right = $('right');
const resultEl = $('result');
const statsEl = $('stats');
const copyDiffBtn = $('copy-diff');
const copyHtmlBtn = $('copy-html');

const state = { mode: 'lines', view: 'split', ignoreCase: false, ignoreWhitespace: false };
const AUTO_LIMIT = 300000; // characters in both texts; above this, compare only on button click
const MAX_FILE = 10 * 1024 * 1024;
let lastResult = null;

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

function updateCount(area, out) {
  const text = area.value;
  const lines = text ? text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').length : 0;
  $(out).textContent = `${plural(lines, 'line')} · ${plural([...text].length, 'character')}`;
}

function setSegment(groupId, value) {
  for (const btn of $(groupId).querySelectorAll('[data-value]')) btn.setAttribute('aria-selected', String(btn.dataset.value === value));
}

function showMessage(text, cls = 'eg-empty') {
  resultEl.replaceChildren(EG.el('div', { class: cls }, text));
}

function runCompare() {
  const a = left.value;
  const b = right.value;
  lastResult = null;
  copyDiffBtn.disabled = true;
  copyHtmlBtn.disabled = true;
  if (!a && !b) {
    EGDiffView.stats(statsEl, null);
    showMessage('Paste or type two texts above to see the differences. You can also open or drop text files.');
    return;
  }
  const res = EGTextDiff.compare(a, b, state);
  if (!res.ok) {
    EGDiffView.stats(statsEl, null);
    showMessage('These texts are too different to compare quickly. Try comparing by lines, or compare smaller parts.', 'eg-notice eg-notice-warn');
    return;
  }
  lastResult = res;
  EGDiffView.stats(statsEl, res);
  if (res.identical) {
    const ignoring = [state.ignoreCase && 'case', state.ignoreWhitespace && 'whitespace'].filter(Boolean).join(' and ');
    showMessage(`No differences: the texts are identical${ignoring ? ` (ignoring ${ignoring})` : ''}.`, 'eg-notice eg-notice-ok');
    return;
  }
  EGDiffView.render(resultEl, res, { ...state, collapse: true });
  copyDiffBtn.disabled = false;
  copyHtmlBtn.disabled = false;
}

const saveInputs = EG.debounce(() => {
  chrome.storage.local.set({ lastInputs: { a: left.value, b: right.value } }).catch(() => { /* too large to keep: ignore */ });
}, 500);
const autoCompare = EG.debounce(() => {
  if (left.value.length + right.value.length <= AUTO_LIMIT) runCompare();
  else showMessage('Large texts: click Compare to see the differences.', 'eg-notice');
}, 350);

function onTextChange(area, countId) {
  updateCount(area, countId);
  saveInputs();
  autoCompare();
}

function saveOptions() { chrome.storage.local.set({ options: { ...state } }).catch(() => {}); }

for (const groupId of ['mode', 'view']) {
  $(groupId).addEventListener('click', (event) => {
    const btn = event.target.closest('[data-value]');
    if (!btn) return;
    state[groupId] = btn.dataset.value;
    setSegment(groupId, state[groupId]);
    saveOptions();
    runCompare();
  });
}
$('ignore-case').addEventListener('change', (e) => { state.ignoreCase = e.target.checked; saveOptions(); runCompare(); });
$('ignore-ws').addEventListener('change', (e) => { state.ignoreWhitespace = e.target.checked; saveOptions(); runCompare(); });

left.addEventListener('input', () => onTextChange(left, 'left-count'));
right.addEventListener('input', () => onTextChange(right, 'right-count'));

$('compare').addEventListener('click', runCompare);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); runCompare(); }
});

$('swap').addEventListener('click', () => {
  [left.value, right.value] = [right.value, left.value];
  updateCount(left, 'left-count');
  updateCount(right, 'right-count');
  saveInputs();
  runCompare();
});

$('clear').addEventListener('click', () => {
  left.value = '';
  right.value = '';
  updateCount(left, 'left-count');
  updateCount(right, 'right-count');
  chrome.storage.local.remove('lastInputs').catch(() => {});
  runCompare();
  left.focus();
});

copyDiffBtn.addEventListener('click', async () => {
  const text = EGTextDiff.unified(left.value, right.value, state);
  if (text === null) { EG.toast('The texts are too different to build a diff quickly.', 'error'); return; }
  if (!text) { EG.toast('No line differences to copy.', 'info'); return; }
  const ok = await EG.copy(text);
  EG.toast(ok ? 'Unified diff copied' : 'Copy failed', ok ? 'ok' : 'error');
});

copyHtmlBtn.addEventListener('click', async () => {
  if (!lastResult) return;
  const html = EGDiffView.exportHtml(lastResult, state);
  let ok = false;
  try {
    // Rich HTML for editors and email; the HTML source as plain text for code editors.
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }),
      'text/plain': new Blob([html], { type: 'text/plain' }),
    })]);
    ok = true;
  } catch {
    ok = await EG.copy(html);
  }
  EG.toast(ok ? 'HTML copied' : 'Copy failed', ok ? 'ok' : 'error');
});

// ----- files: Open file buttons and drag & drop onto a text box
async function loadFile(file, area, countId) {
  if (!file) return;
  if (file.size > MAX_FILE) { EG.toast('That file is larger than 10 MB.', 'error'); return; }
  const text = await file.text();
  if (/\u0000/.test(text.slice(0, 4096))) { EG.toast('That looks like a binary file, not text.', 'error'); return; }
  area.value = text;
  onTextChange(area, countId);
  EG.toast(`Loaded ${file.name}`, 'ok');
}

for (const [side, countId] of [['left', 'left-count'], ['right', 'right-count']]) {
  const area = $(side);
  const input = $(`file-${side}`);
  $(`open-${side}`).addEventListener('click', () => input.click());
  input.addEventListener('change', () => { loadFile(input.files[0], area, countId); input.value = ''; });
  area.addEventListener('dragover', (event) => {
    if (![...event.dataTransfer.types].includes('Files')) return;
    event.preventDefault();
    area.classList.add('tc-drop');
  });
  area.addEventListener('dragleave', () => area.classList.remove('tc-drop'));
  area.addEventListener('drop', (event) => {
    area.classList.remove('tc-drop');
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    loadFile(event.dataTransfer.files[0], area, countId);
  });
}

(async () => {
  const { lastInputs, options } = await chrome.storage.local.get(['lastInputs', 'options']).catch(() => ({}));
  if (options) for (const key of Object.keys(state)) if (options[key] !== undefined) state[key] = options[key];
  if (lastInputs) { left.value = lastInputs.a || ''; right.value = lastInputs.b || ''; }
  setSegment('mode', state.mode);
  setSegment('view', state.view);
  $('ignore-case').checked = state.ignoreCase;
  $('ignore-ws').checked = state.ignoreWhitespace;
  updateCount(left, 'left-count');
  updateCount(right, 'right-count');
  runCompare();
})();
