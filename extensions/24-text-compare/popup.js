'use strict';
// Text Compare quick mode: two small boxes and an inline diff. "Open full compare" continues with the same texts.

const a = document.getElementById('a');
const b = document.getElementById('b');
const resultEl = document.getElementById('result');
const statsEl = document.getElementById('stats');
let mode = 'lines';

function setMode(value) {
  mode = value;
  for (const btn of document.querySelectorAll('#mode [data-value]')) btn.setAttribute('aria-selected', String(btn.dataset.value === value));
}

function run() {
  if (!a.value && !b.value) {
    EGDiffView.stats(statsEl, null);
    resultEl.replaceChildren(EG.el('div', { class: 'eg-empty' }, 'Paste two texts to see what changed.'));
    return;
  }
  const res = EGTextDiff.compare(a.value, b.value, { mode, timeout: 1500 });
  EGDiffView.stats(statsEl, res);
  if (!res.ok) {
    resultEl.replaceChildren(EG.el('div', { class: 'eg-empty' }, 'Too different to compare here. Open the full compare.'));
    return;
  }
  if (res.identical) {
    resultEl.replaceChildren(EG.el('div', { class: 'eg-empty' }, 'No differences: the texts are identical.'));
    return;
  }
  EGDiffView.render(resultEl, res, { view: 'inline', compact: true, collapse: true });
}

const save = () => chrome.storage.local.set({ lastInputs: { a: a.value, b: b.value } }).catch(() => {});
const saveSoon = EG.debounce(save, 400);
const runSoon = EG.debounce(run, 200);
for (const area of [a, b]) area.addEventListener('input', () => { runSoon(); saveSoon(); });

document.getElementById('mode').addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-value]');
  if (!btn) return;
  setMode(btn.dataset.value);
  run();
  const { options = {} } = await chrome.storage.local.get('options').catch(() => ({}));
  chrome.storage.local.set({ options: { ...options, mode } }).catch(() => {});
});

document.getElementById('swap').addEventListener('click', () => {
  [a.value, b.value] = [b.value, a.value];
  run();
  save();
});

document.getElementById('clear').addEventListener('click', () => {
  a.value = '';
  b.value = '';
  chrome.storage.local.remove('lastInputs').catch(() => {});
  run();
  a.focus();
});

document.getElementById('open-full').addEventListener('click', async () => {
  await save();
  await chrome.tabs.create({ url: chrome.runtime.getURL('pages/compare.html') });
  window.close();
});

(async () => {
  const { lastInputs, options } = await chrome.storage.local.get(['lastInputs', 'options']).catch(() => ({}));
  setMode(options?.mode || 'lines');
  if (lastInputs) { a.value = lastInputs.a || ''; b.value = lastInputs.b || ''; }
  run();
  a.focus();
})();
