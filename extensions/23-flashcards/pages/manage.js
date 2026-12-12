'use strict';
/* Manage page: decks, card list (search, "needs an answer" filter), add/edit/delete, CSV import (with preview)
   and CSV export. */
const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const M = { decks: [], cards: [], deck: params.get('deck') || 'all', editingId: '', pending: null };
if (params.get('filter') === 'needs') $('#only-needs').checked = true;

const TRASH = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
const PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>';
function svg(markup) { const t = document.createElement('template'); t.innerHTML = markup; return t.content.firstChild; }

function armed(label, action, content = () => svg(TRASH), cls = 'eg-icon-btn') {
  const btn = EG.el('button', { type: 'button', class: `${cls} delete`, title: label, 'aria-label': label }, content());
  let timer = 0;
  btn.addEventListener('click', () => {
    if (btn.classList.contains('armed')) { clearTimeout(timer); action(); return; }
    btn.classList.add('armed');
    btn.replaceChildren('Delete?');
    timer = setTimeout(() => { btn.classList.remove('armed'); btn.replaceChildren(content()); }, 3000);
  });
  return btn;
}

const deckName = (id) => M.decks.find((d) => d.id === id)?.name || 'Inbox';

function dueText(card) {
  if (FC.needsAnswer(card)) return 'Needs an answer';
  if (FC.isNew(card)) return 'New';
  if (card.srs.due <= FC.endOfDay()) return 'Due today';
  const days = Math.max(1, Math.round((card.srs.due - Date.now()) / FC.DAY));
  return `Next review in ${days} day${days === 1 ? '' : 's'}`;
}

async function reload() {
  const data = await FCS.load();
  M.decks = data.decks;
  M.cards = data.cards;
  if (M.deck !== 'all' && !M.decks.some((d) => d.id === M.deck)) M.deck = 'all';
  render();
}

function renderDecks() {
  const count = (id) => M.cards.filter((c) => c.deckId === id).length;
  const btn = (id, name, n) => EG.el('button', { type: 'button', class: 'deck-btn', dataset: { deck: id }, 'aria-current': String(M.deck === id), onclick: () => { M.deck = id; render(); } },
    EG.el('span', { class: 'eg-truncate' }, name), EG.el('span', { class: 'n' }, n));
  $('#deck-nav').replaceChildren(btn('all', 'All cards', M.cards.length), ...M.decks.map((d) => btn(d.id, d.name, count(d.id))));
  const deck = M.decks.find((d) => d.id === M.deck);
  $('#deck-tools').hidden = !deck;
  if (deck) {
    const tools = [EG.el('button', { type: 'button', class: 'eg-btn eg-btn-sm', id: 'rename-deck', onclick: () => startRename(deck) }, 'Rename deck')];
    if (deck.id !== FCS.INBOX.id) tools.push(armed(`Delete deck ${deck.name} and its ${count(deck.id)} cards`, () => deleteDeck(deck.id), () => 'Delete deck', 'eg-btn eg-btn-sm eg-btn-danger'));
    $('#deck-tools').replaceChildren(...tools);
  }
  $('#study-link').href = `study.html?deck=${encodeURIComponent(M.deck)}`;
  const options = M.decks.map((d) => EG.el('option', { value: d.id }, d.name));
  for (const sel of ['#f-deck', '#import-deck']) {
    const keep = $(sel).value;
    $(sel).replaceChildren(...options.map((o) => o.cloneNode(true)));
    $(sel).value = M.decks.some((d) => d.id === keep) ? keep : (deck?.id || M.decks[0].id);
  }
}

function filtered() {
  const words = $('#search').value.toLowerCase().split(/\s+/).filter(Boolean);
  return M.cards
    .filter((c) => M.deck === 'all' || c.deckId === M.deck)
    .filter((c) => !$('#only-needs').checked || FC.needsAnswer(c))
    .filter((c) => { const hay = `${c.front}\n${c.back}\n${(c.tags || []).join(' ')}`.toLowerCase(); return words.every((w) => hay.includes(w)); })
    .sort((a, b) => b.created - a.created);
}

function renderCards() {
  const list = filtered();
  $('#list-info').textContent = `${list.length} card${list.length === 1 ? '' : 's'}${M.deck === 'all' ? '' : ` in ${deckName(M.deck)}`}`;
  if (!list.length) {
    $('#cards').replaceChildren(EG.el('div', { class: 'eg-empty', style: { margin: '12px' } }, M.cards.length ? 'No cards match.' : 'No cards yet. Add one, import a CSV file, or right-click selected text on a page and choose “Make flashcard from selection”.'));
    return;
  }
  $('#cards').replaceChildren(...list.map((c) => EG.el('div', { class: 'card-row', dataset: { id: c.id } },
    EG.el('div', { class: 'q' }, c.front),
    FC.needsAnswer(c) ? EG.el('div', {}, EG.el('span', { class: 'eg-badge eg-badge-warn' }, 'Needs an answer')) : EG.el('div', { class: 'a' }, c.back),
    EG.el('div', { class: 'meta' }, EG.el('span', {}, deckName(c.deckId)), EG.el('span', {}, dueText(c)), (c.tags || []).length ? EG.el('span', {}, c.tags.map((t) => `#${t}`).join(' ')) : null),
    EG.el('div', { class: 'row-actions' },
      EG.el('button', { type: 'button', class: 'eg-icon-btn edit', title: 'Edit card', 'aria-label': 'Edit card', onclick: () => openForm(c) }, svg(PENCIL)),
      armed('Delete card', () => deleteCard(c.id))))));
}

function render() { renderDecks(); renderCards(); }

// ------------------------------------------------------------------ cards
function openForm(card) {
  M.editingId = card?.id || '';
  $('#f-front').value = card?.front || '';
  $('#f-back').value = card?.back || '';
  $('#f-tags').value = (card?.tags || []).join(' ');
  $('#f-deck').value = card?.deckId || (M.deck !== 'all' ? M.deck : M.decks[0].id);
  $('#f-save').textContent = card ? 'Save changes' : 'Add card';
  $('#card-form').hidden = false;
  $('#card-form').scrollIntoView({ block: 'nearest' });
  (card && FC.needsAnswer(card) ? $('#f-back') : $('#f-front')).focus();
}

async function saveForm(event) {
  event.preventDefault();
  const front = $('#f-front').value.trim();
  if (!front) { EG.toast('The front of the card cannot be empty.', 'error'); return; }
  const fields = { front, back: $('#f-back').value.trim(), deckId: $('#f-deck').value, tags: FC.normalizeTags($('#f-tags').value) };
  const existing = M.cards.find((c) => c.id === M.editingId);
  const card = existing ? { ...existing, ...fields, updated: Date.now() } : FC.newCard(fields);
  await FCS.saveCard(card);
  $('#card-form').hidden = true;
  EG.toast(existing ? 'Card saved' : 'Card added', 'ok');
  await reload();
}

async function deleteCard(id) {
  await FCS.deleteCards([id]);
  EG.toast('Card deleted');
  await reload();
}

// ------------------------------------------------------------------ decks
async function addDeck(event) {
  event.preventDefault();
  const name = $('#deck-name').value.trim();
  if (!name) return;
  const deck = await FCS.ensureDeck(M.decks, name);
  $('#deck-name').value = '';
  M.deck = deck.id;
  await reload();
}

function startRename(deck) {
  const input = EG.el('input', { class: 'eg-input', value: deck.name, maxlength: '60', 'aria-label': 'Deck name' });
  const save = async () => {
    const name = input.value.trim();
    if (name && !M.decks.some((d) => d.id !== deck.id && d.name.toLowerCase() === name.toLowerCase())) {
      deck.name = name;
      await FCS.saveDecks(M.decks);
    } else if (name !== deck.name) EG.toast('Use a different name.', 'error');
    await reload();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') reload(); });
  $('#deck-tools').replaceChildren(input, EG.el('button', { type: 'button', class: 'eg-btn eg-btn-sm eg-btn-dark', onclick: save }, 'Save'));
  input.focus();
  input.select();
}

async function deleteDeck(id) {
  const ids = M.cards.filter((c) => c.deckId === id).map((c) => c.id);
  if (ids.length) await FCS.deleteCards(ids);
  await FCS.saveDecks(M.decks.filter((d) => d.id !== id));
  M.deck = 'all';
  EG.toast('Deck deleted');
  await reload();
}

// ------------------------------------------------------------------ CSV
async function readCsv(file) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) { EG.toast('This file is too large (max 20 MB).', 'error'); return; }
  const result = FC.rowsToItems(FC.parseCsv(await file.text()));
  $('#csv-file').value = '';
  if (!result.items.length) { EG.toast('No cards found. The file needs a front column (front,back,deck,tags).', 'error', 4000); return; }
  M.pending = result;
  $('#import-title').textContent = `Import from ${file.name}`;
  $('#import-info').textContent = `Found ${result.items.length} card${result.items.length === 1 ? '' : 's'}${result.hasHeader ? ' (header row detected)' : ' (columns read as front, back, deck, tags)'}${result.skipped ? `, ${result.skipped} row${result.skipped === 1 ? '' : 's'} without a front skipped` : ''}. Preview of the first rows:`;
  const head = EG.el('tr', {}, ['Front', 'Back', 'Deck', 'Tags'].map((h) => EG.el('th', {}, h)));
  const rows = result.items.slice(0, 8).map((i) => EG.el('tr', {}, EG.el('td', {}, i.front), EG.el('td', {}, i.back), EG.el('td', {}, i.deck), EG.el('td', {}, i.tags.join(' '))));
  $('#import-table').replaceChildren(head, ...rows);
  $('#import-go').textContent = `Import ${result.items.length} card${result.items.length === 1 ? '' : 's'}`;
  $('#import-box').hidden = false;
}

async function runImport() {
  if (!M.pending) return;
  const fallback = $('#import-deck').value;
  const skipDupes = $('#skip-dupes').checked;
  const seen = new Set(M.cards.map((c) => `${c.deckId}\u0000${c.front.trim().toLowerCase()}`));
  const batch = [];
  let dupes = 0;
  const now = Date.now();
  for (const [i, item] of M.pending.items.entries()) {
    const deckId = item.deck ? (await FCS.ensureDeck(M.decks, item.deck)).id : fallback;
    const key = `${deckId}\u0000${item.front.toLowerCase()}`;
    if (skipDupes && seen.has(key)) { dupes++; continue; }
    seen.add(key);
    batch.push(FC.newCard({ front: item.front, back: item.back, deckId, tags: item.tags }, now + i));
  }
  if (batch.length) await FCS.saveCards(batch);
  M.pending = null;
  $('#import-box').hidden = true;
  EG.toast(`Imported ${batch.length} card${batch.length === 1 ? '' : 's'}${dupes ? `, ${dupes} already existed` : ''}`, 'ok', 3500);
  await reload();
}

function exportCsv() {
  const cards = M.cards.filter((c) => M.deck === 'all' || c.deckId === M.deck).sort((a, b) => a.created - b.created);
  if (!cards.length) { EG.toast('There are no cards to export here.', 'error'); return; }
  const slug = (M.deck === 'all' ? 'all' : deckName(M.deck)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'deck';
  EG.download(`flashcards-${slug}-${EG.today()}.csv`, `﻿${FC.cardsToCsv(cards, M.decks)}`, 'text/csv;charset=utf-8');
  EG.toast(`Exported ${cards.length} card${cards.length === 1 ? '' : 's'}`, 'ok');
}

// ------------------------------------------------------------------ events
$('#search').addEventListener('input', renderCards);
$('#only-needs').addEventListener('change', renderCards);
$('#new-card').addEventListener('click', () => openForm(null));
$('#card-form').addEventListener('submit', saveForm);
$('#f-cancel').addEventListener('click', () => { $('#card-form').hidden = true; });
$('#deck-form').addEventListener('submit', addDeck);
$('#csv-file').addEventListener('change', (e) => readCsv(e.target.files[0]));
$('#import-go').addEventListener('click', runImport);
$('#import-cancel').addEventListener('click', () => { M.pending = null; $('#import-box').hidden = true; });
$('#export').addEventListener('click', exportCsv);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && Object.keys(changes).some((k) => k.startsWith(FCS.CARD) || k === FCS.DECKS) && $('#card-form').hidden && !M.pending) reload();
});

reload();
