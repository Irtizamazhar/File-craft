'use strict';
// Case Converter popup: convert the text in the box, copy it, undo. Draft text is kept in chrome.storage.session
// (cleared when the browser closes). When the popup opens it picks up the text selected on the current page.

const textEl = document.getElementById('text');
const countsEl = document.getElementById('counts');
const sourceEl = document.getElementById('source');
const undoBtn = document.getElementById('undo');
const caseButtons = EG.$$('.cc-case');
const history = [];

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

function updateCounts() {
  const c = EGCase.counts(textEl.value);
  countsEl.textContent = `${plural(c.characters, 'character')} · ${plural(c.words, 'word')} · ${plural(c.lines, 'line')}`;
}

const saveDraft = EG.debounce(() => { chrome.storage.session.set({ draft: textEl.value }).catch(() => {}); }, 250);

function markCase(caseId) {
  for (const btn of caseButtons) btn.setAttribute('aria-pressed', String(btn.dataset.case === caseId));
}

/** Replace the box content; the previous content goes on the undo stack. */
function setText(value) {
  if (value !== textEl.value) {
    history.push(textEl.value);
    if (history.length > 50) history.shift();
  }
  textEl.value = value;
  undoBtn.disabled = !history.length;
  updateCounts();
  saveDraft();
}

function applyCase(caseId) {
  const value = textEl.value;
  if (!value.trim()) {
    EG.toast('Type or paste some text first.', 'error');
    textEl.focus();
    return;
  }
  const start = textEl.selectionStart;
  const end = textEl.selectionEnd;
  const partial = document.activeElement === textEl && start !== end;
  if (partial) {
    // Only the part selected inside the box is converted.
    const converted = EGCase.convert(caseId, value.slice(start, end));
    setText(value.slice(0, start) + converted + value.slice(end));
    textEl.focus();
    textEl.setSelectionRange(start, start + converted.length);
  } else {
    setText(EGCase.convert(caseId, value));
  }
  markCase(caseId);
}

for (const btn of caseButtons) {
  btn.setAttribute('aria-pressed', 'false');
  // Keep the selection inside the textarea when a case button is clicked.
  btn.addEventListener('mousedown', (event) => event.preventDefault());
  btn.addEventListener('click', () => applyCase(btn.dataset.case));
}

textEl.addEventListener('input', () => {
  markCase(null);
  sourceEl.hidden = true;
  updateCounts();
  saveDraft();
});

document.getElementById('copy').addEventListener('click', async () => {
  if (!textEl.value) { EG.toast('Nothing to copy yet.', 'error'); return; }
  EG.toast((await EG.copy(textEl.value)) ? 'Copied to the clipboard' : 'Copy failed', 'ok');
});

undoBtn.addEventListener('click', () => {
  if (!history.length) return;
  textEl.value = history.pop();
  undoBtn.disabled = !history.length;
  markCase(null);
  updateCounts();
  saveDraft();
});

document.getElementById('clear').addEventListener('click', () => {
  if (!textEl.value) return;
  setText('');
  markCase(null);
  sourceEl.hidden = true;
  textEl.focus();
});

/** Text selected on the current page (or in its focused text field). Password fields are never read. */
async function readPageSelection() {
  try {
    const tab = await EG.activeTab();
    if (!tab || !EG.canScript(tab.url)) return '';
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const el = document.activeElement;
        if (el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|url|tel)$/.test(el.type)))) {
          try { return el.value.slice(el.selectionStart, el.selectionEnd); } catch { return ''; }
        }
        return String(document.getSelection() || '');
      },
    });
    return typeof res?.result === 'string' ? res.result.slice(0, 200000) : '';
  } catch {
    return ''; // page not scriptable: just start with the saved draft
  }
}

(async () => {
  const { draft = '' } = await chrome.storage.session.get('draft').catch(() => ({}));
  textEl.value = draft;
  updateCounts();
  const selected = await readPageSelection();
  if (selected.trim() && selected !== textEl.value) {
    setText(selected);
    sourceEl.hidden = false;
  }
  textEl.focus();
})();
