'use strict';
/* Quick Notes popup: list of notes <-> editor. Each note is its own chrome.storage.local key ("note:<id>"),
   so the popup and the context-menu clipper never overwrite each other. Text is saved 300 ms after typing stops,
   and again when the popup closes. */

const $ = (sel) => document.querySelector(sel);
const els = {
  listView: $('#list-view'), editorView: $('#editor-view'), search: $('#search'), newNote: $('#new-note'),
  tagFilter: $('#tag-filter'), notes: $('#notes'), count: $('#count'), back: $('#back'), saveState: $('#save-state'),
  pin: $('#pin'), del: $('#delete'), body: $('#body'), chips: $('#tag-chips'), tagInput: $('#tag-input'),
  suggestions: $('#tag-suggestions'), meta: $('#meta'), undoBar: $('#undo-bar'), undoText: $('#undo-text'), undo: $('#undo'),
};

const S = {
  notes: new Map(), // id -> stored note
  query: '',
  tag: '',
  current: null, // note open in the editor (may not be stored yet)
  stored: false, // true once the current note exists in storage
  timer: 0,
  undoTimer: 0,
  lastDeleted: null,
};

const PIN_SVG = '<svg class="pin-mark" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';

// ------------------------------------------------------------------ helpers
function relTime(ts) {
  const diff = (Date.now() - ts) / 1000;
  if (diff < 45) return 'just now';
  if (diff < 3600) return `${Math.max(1, Math.round(diff / 60))} min ago`;
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'yesterday';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

function svgNode(markup) {
  const tpl = document.createElement('template');
  tpl.innerHTML = markup; // static markup from this file only
  return tpl.content.firstChild;
}

async function loadNotes() {
  const all = await chrome.storage.local.get(null);
  S.notes.clear();
  for (const [key, value] of Object.entries(all)) {
    if (key.startsWith(QN.PREFIX) && value && value.id) S.notes.set(value.id, value);
  }
}

// ------------------------------------------------------------------ list view
function renderList() {
  const notes = QN.sort([...S.notes.values()]);
  const tags = QN.allTags(notes);
  if (S.tag && !tags.some((t) => t.tag === S.tag)) S.tag = '';

  els.tagFilter.hidden = !tags.length;
  els.tagFilter.replaceChildren(
    EG.el('button', { type: 'button', class: 'filter-chip', 'aria-pressed': String(!S.tag), onclick: () => { S.tag = ''; renderList(); } }, 'All'),
    ...tags.map(({ tag, count }) => EG.el('button', {
      type: 'button', class: 'filter-chip', 'aria-pressed': String(S.tag === tag), dataset: { tag },
      onclick: () => { S.tag = S.tag === tag ? '' : tag; renderList(); },
    }, `#${tag}`, EG.el('span', { class: 'n' }, count))),
  );

  const shown = notes.filter((n) => QN.matches(n, S.query, S.tag));
  if (!notes.length) {
    els.notes.replaceChildren(EG.el('div', { class: 'eg-empty list-empty' }, 'No notes yet. Click “New note” to write one, or right-click selected text on a page and choose “Add selection to Quick Notes”.'));
  } else if (!shown.length) {
    els.notes.replaceChildren(EG.el('div', { class: 'eg-empty list-empty' }, 'No notes match your search.'));
  } else {
    els.notes.replaceChildren(...shown.map((note) => {
      const snippet = QN.snippet(note.body);
      return EG.el('button', {
        type: 'button', role: 'listitem', class: `note-item${note.pinned ? ' pinned' : ''}`, dataset: { id: note.id },
        title: QN.title(note.body), onclick: () => openEditor(S.notes.get(note.id)),
      },
      EG.el('span', { class: 'note-top' }, note.pinned ? svgNode(PIN_SVG) : null,
        EG.el('span', { class: 'note-title' }, QN.title(note.body)),
        EG.el('span', { class: 'note-date' }, relTime(note.updated))),
      snippet ? EG.el('span', { class: 'note-snippet' }, snippet) : null,
      (note.tags || []).length ? EG.el('span', { class: 'note-tags' }, note.tags.map((t) => EG.el('span', { class: 'eg-badge' }, `#${t}`))) : null);
    }));
  }
  const total = notes.length;
  els.count.textContent = shown.length !== total ? `${shown.length} of ${total} notes` : `${total} note${total === 1 ? '' : 's'}`;
}

function showList() {
  els.editorView.hidden = true;
  els.listView.hidden = false;
  renderList();
}

// ------------------------------------------------------------------ editor
function setSaveState(text, cls = '') {
  els.saveState.textContent = text;
  els.saveState.className = `save-state ${cls}`;
}

function renderPin() {
  const pinned = !!S.current?.pinned;
  els.pin.setAttribute('aria-pressed', String(pinned));
  els.pin.title = pinned ? 'Unpin' : 'Pin to top';
  els.pin.setAttribute('aria-label', els.pin.title);
}

function renderChips() {
  const tags = S.current?.tags || [];
  els.chips.replaceChildren(...tags.map((tag) => EG.el('span', { class: 'chip', dataset: { tag } }, `#${tag}`,
    EG.el('button', { type: 'button', 'aria-label': `Remove tag ${tag}`, title: 'Remove tag', onclick: () => removeTag(tag) }, '×'))));
  const all = QN.allTags([...S.notes.values()]).map((t) => t.tag).filter((t) => !tags.includes(t));
  els.suggestions.replaceChildren(...all.map((t) => EG.el('option', { value: t })));
}

function renderMeta() {
  const n = S.current;
  if (!n) return;
  const parts = [];
  if (S.stored) parts.push(EG.el('span', {}, `Edited ${relTime(n.updated)}`));
  parts.push(EG.el('span', {}, `${QN.words(els.body.value)} words`));
  if (n.source) {
    parts.push(EG.el('a', { href: n.source, target: '_blank', rel: 'noopener noreferrer', title: n.source }, `From ${EG.hostname(n.source) || 'web page'}`));
  }
  els.meta.replaceChildren(...parts.flatMap((p, i) => (i ? [EG.el('span', { 'aria-hidden': 'true' }, '·'), p] : [p])));
}

function openEditor(note, { isNew = false } = {}) {
  if (!note) return;
  S.current = { ...note, tags: [...(note.tags || [])] };
  S.stored = !isNew;
  els.listView.hidden = true;
  els.editorView.hidden = false;
  els.body.value = note.body || '';
  els.tagInput.value = '';
  renderPin();
  renderChips();
  renderMeta();
  setSaveState(isNew ? 'New note' : '');
  els.body.focus();
  els.body.setSelectionRange(els.body.value.length, els.body.value.length);
  els.body.scrollTop = els.body.scrollHeight;
  if (S.stored) chrome.storage.session.set({ openNote: note.id }).catch(() => {});
}

function scheduleSave() {
  setSaveState('Saving…');
  clearTimeout(S.timer);
  S.timer = setTimeout(saveNow, 300);
}

/** Writes the open note. Empty notes are not kept. The storage call starts synchronously, so it also runs on pagehide. */
function saveNow() {
  clearTimeout(S.timer);
  S.timer = 0;
  const note = S.current;
  if (!note) return Promise.resolve();
  note.body = els.body.value;
  if (QN.isEmpty(note)) {
    setSaveState('');
    if (!S.stored) return Promise.resolve();
    S.stored = false;
    S.notes.delete(note.id);
    chrome.storage.session.remove('openNote').catch(() => {});
    return chrome.storage.local.remove(QN.key(note.id));
  }
  note.updated = Date.now();
  const copy = { ...note, tags: [...note.tags] };
  S.notes.set(note.id, copy);
  const write = chrome.storage.local.set({ [QN.key(note.id)]: copy });
  if (!S.stored) {
    S.stored = true;
    chrome.storage.session.set({ openNote: note.id }).catch(() => {});
  }
  return write.then(() => {
    if (S.current?.id !== note.id) return;
    setSaveState('Saved', 'ok');
    renderMeta();
    els.count.textContent = `${S.notes.size} note${S.notes.size === 1 ? '' : 's'}`;
  })
    .catch((err) => { setSaveState('Not saved', ''); EG.toast(`Could not save: ${err.message}`, 'error', 4000); });
}

async function closeEditor() {
  await saveNow();
  S.current = null;
  S.stored = false;
  chrome.storage.session.remove('openNote').catch(() => {});
  showList();
  els.search.focus();
}

function commitTag() {
  if (!S.current) return;
  const value = els.tagInput.value;
  if (!value.trim()) return;
  let tags = S.current.tags;
  for (const part of value.split(',')) tags = QN.addTag(tags, part);
  S.current.tags = tags;
  els.tagInput.value = '';
  renderChips();
  scheduleSave();
}

function removeTag(tag) {
  S.current.tags = S.current.tags.filter((t) => t !== tag);
  renderChips();
  scheduleSave();
  els.tagInput.focus();
}

async function deleteCurrent() {
  const note = { ...S.current, body: els.body.value, tags: [...S.current.tags] };
  clearTimeout(S.timer);
  S.timer = 0;
  if (S.stored) await chrome.storage.local.remove(QN.key(note.id));
  S.notes.delete(note.id);
  S.current = null;
  S.stored = false;
  chrome.storage.session.remove('openNote').catch(() => {});
  showList();
  if (!QN.isEmpty(note)) showUndo(note);
}

function showUndo(note) {
  S.lastDeleted = note;
  els.undoText.textContent = `Deleted “${QN.title(note.body)}”`;
  els.undoBar.hidden = false;
  clearTimeout(S.undoTimer);
  S.undoTimer = setTimeout(() => { els.undoBar.hidden = true; S.lastDeleted = null; }, 7000);
}

async function undoDelete() {
  const note = S.lastDeleted;
  if (!note) return;
  clearTimeout(S.undoTimer);
  await chrome.storage.local.set({ [QN.key(note.id)]: note });
  S.notes.set(note.id, note);
  S.lastDeleted = null;
  els.undoBar.hidden = true;
  renderList();
  EG.toast('Note restored', 'ok');
}

// ------------------------------------------------------------------ export
async function exportAll(kind) {
  if (S.current) await saveNow();
  const notes = [...S.notes.values()];
  if (!notes.length) { EG.toast('There are no notes to export yet.', 'error'); return; }
  const md = kind === 'md';
  EG.download(`quick-notes-${EG.today()}.${md ? 'md' : 'txt'}`, md ? QN.allToMd(notes) : QN.allToTxt(notes),
    md ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8');
  EG.toast(`Exported ${notes.length} note${notes.length === 1 ? '' : 's'}`, 'ok');
}

async function exportNote(kind) {
  if (!S.current) return;
  await saveNow();
  const note = { ...S.current, body: els.body.value };
  if (QN.isEmpty(note)) { EG.toast('This note is empty.', 'error'); return; }
  const md = kind === 'md';
  EG.download(QN.fileName(note, md ? 'md' : 'txt'), md ? QN.toMd(note) : QN.toTxt(note), md ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8');
  EG.toast('Note exported', 'ok');
}

// ------------------------------------------------------------------ menus
const menus = [];
function closeMenus() {
  for (const { btn, menu } of menus) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
}
function setupMenu(btn, menu, onPick) {
  menus.push({ btn, menu });
  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    const willOpen = menu.hidden;
    closeMenus();
    if (willOpen) {
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      menu.querySelector('button')?.focus();
    }
  });
  menu.addEventListener('click', (event) => {
    const item = event.target.closest('button');
    if (!item) return;
    event.stopPropagation();
    closeMenus();
    onPick(item);
  });
}

// ------------------------------------------------------------------ events
setupMenu($('#export-all-btn'), $('#export-all-menu'), (item) => exportAll(item.dataset.exportAll));
setupMenu($('#export-note-btn'), $('#export-note-menu'), (item) => exportNote(item.dataset.exportNote));
document.addEventListener('click', closeMenus);

els.search.addEventListener('input', () => { S.query = els.search.value; renderList(); });
els.search.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') els.notes.querySelector('.note-item')?.click();
});
els.newNote.addEventListener('click', () => {
  const note = QN.create('');
  if (S.tag) note.tags = [S.tag];
  openEditor(note, { isNew: true });
});
els.back.addEventListener('click', closeEditor);
els.body.addEventListener('input', () => { scheduleSave(); renderMeta(); });
els.pin.addEventListener('click', () => {
  S.current.pinned = !S.current.pinned;
  renderPin();
  saveNow();
});
els.del.addEventListener('click', deleteCurrent);
els.undo.addEventListener('click', undoDelete);
els.tagInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); commitTag(); }
  else if (event.key === 'Backspace' && !els.tagInput.value && S.current?.tags.length) {
    S.current.tags = S.current.tags.slice(0, -1);
    renderChips();
    scheduleSave();
  }
});
els.tagInput.addEventListener('blur', commitTag);

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (menus.some(({ menu }) => !menu.hidden)) { closeMenus(); event.preventDefault(); return; }
  if (!els.editorView.hidden) { event.preventDefault(); closeEditor(); }
});

// Save pending text when the popup closes.
window.addEventListener('pagehide', () => { if (S.timer) saveNow(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && S.timer) saveNow(); });

// Notes added elsewhere (context menu, another window) show up live.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  let touched = false;
  for (const [key, change] of Object.entries(changes)) {
    if (!key.startsWith(QN.PREFIX)) continue;
    const id = key.slice(QN.PREFIX.length);
    if (S.current?.id === id) continue;
    touched = true;
    if (change.newValue) S.notes.set(id, change.newValue);
    else S.notes.delete(id);
  }
  if (touched && !els.listView.hidden) renderList();
});

(async function init() {
  await loadNotes();
  const { openNote } = await chrome.storage.session.get('openNote').catch(() => ({}));
  if (openNote && S.notes.has(openNote)) openEditor(S.notes.get(openNote));
  else { showList(); els.search.focus(); }
})();
