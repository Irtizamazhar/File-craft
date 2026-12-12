'use strict';
/* Study session: due cards first, then new cards; grade with Again/Hard/Good/Easy (SM-2). "Again" shows the card
   again later in the same session. Every answer is saved immediately. */
const $ = (sel) => document.querySelector(sel);
const deckParam = new URLSearchParams(location.search).get('deck') || 'all';
const S = { cards: new Map(), pool: [], queue: [], current: null, revealed: false, total: 0, done: 0, tally: { again: 0, hard: 0, good: 0, easy: 0 } };

function show(el, on) { el.hidden = !on; }

function updateProgress() {
  const left = S.queue.length + (S.current ? 1 : 0);
  $('#left').textContent = left ? `${left} card${left === 1 ? '' : 's'} left` : '';
  $('#bar').style.width = S.total ? `${Math.round((S.done / (S.done + left || 1)) * 100)}%` : '0';
}

function next() {
  S.current = S.queue.length ? S.cards.get(S.queue.shift()) : null;
  S.revealed = false;
  if (!S.current) { finish(); return; }
  $('#front').textContent = S.current.front;
  $('#back').textContent = S.current.back;
  $('#tags').replaceChildren(...(S.current.tags || []).map((t) => EG.el('span', { class: 'eg-badge eg-badge-muted' }, `#${t}`)));
  show($('#card'), true);
  show($('#divider'), false);
  show($('#back'), false);
  show($('#reveal-row'), true);
  show($('#grade-row'), false);
  show($('#done'), false);
  $('#show').focus();
  updateProgress();
}

function reveal() {
  if (!S.current || S.revealed) return;
  S.revealed = true;
  const labels = FC.preview(S.current.srs);
  for (const el of document.querySelectorAll('[data-iv]')) el.textContent = labels[el.dataset.iv];
  show($('#divider'), true);
  show($('#back'), true);
  show($('#reveal-row'), false);
  show($('#grade-row'), true);
  document.querySelector('[data-grade="good"]').focus();
}

async function grade(g) {
  if (!S.current || !S.revealed) return;
  const card = S.current;
  card.srs = FC.schedule(card.srs, g, Date.now());
  card.updated = Date.now();
  S.tally[g]++;
  S.done++;
  if (g === 'again') S.queue.splice(Math.min(3, S.queue.length), 0, card.id);
  S.current = null;
  await FCS.saveCard(card);
  next();
}

function finish() {
  show($('#card'), false);
  show($('#reveal-row'), false);
  show($('#grade-row'), false);
  show($('#done'), true);
  updateProgress();
  $('#bar').style.width = S.total ? '100%' : '0';
  const reviewed = Object.values(S.tally).reduce((a, b) => a + b, 0);
  const moreNew = S.pool.filter((c) => !FC.needsAnswer(c) && FC.isNew(c)).length;
  if (!S.total) {
    $('#done-title').textContent = 'Nothing to study right now';
    $('#done-text').textContent = 'There are no due or new cards here. Add cards or come back later.';
  } else {
    $('#done-title').textContent = 'Session complete';
    $('#done-text').textContent = `You reviewed ${reviewed} answer${reviewed === 1 ? '' : 's'}. Your next reviews are scheduled.`;
  }
  $('#summary').replaceChildren(...(reviewed ? [['again', 'Again'], ['hard', 'Hard'], ['good', 'Good'], ['easy', 'Easy']].map(([k, label]) => EG.el('span', { class: 'eg-badge eg-badge-muted' }, `${label}: ${S.tally[k]}`)) : []));
  const needs = S.pool.filter(FC.needsAnswer).length;
  if (needs) $('#done-text').textContent += ` ${needs} card${needs === 1 ? ' needs' : 's need'} an answer first (Manage cards).`;
  $('#more').hidden = !moreNew;
  $('#more').textContent = `Study ${Math.min(moreNew, FC.NEW_PER_SESSION)} more new card${moreNew === 1 ? '' : 's'}`;
}

function startQueue() {
  S.queue = FC.buildQueue(S.pool, Date.now());
  S.total += S.queue.length;
  next();
}

document.getElementById('show').addEventListener('click', reveal);
for (const btn of document.querySelectorAll('[data-grade]')) btn.addEventListener('click', () => grade(btn.dataset.grade));
$('#more').addEventListener('click', startQueue);
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === ' ' || e.key === 'Enter') && !S.revealed && S.current) { e.preventDefault(); reveal(); return; }
  const g = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy' }[e.key];
  if (g && S.revealed) { e.preventDefault(); grade(g); }
});

(async function init() {
  const { decks, cards } = await FCS.load();
  for (const c of cards) S.cards.set(c.id, c);
  const deck = decks.find((d) => d.id === deckParam);
  S.pool = deck ? cards.filter((c) => c.deckId === deck.id) : cards;
  $('#deck-name').textContent = deck ? deck.name : 'All decks';
  document.title = `${deck ? deck.name : 'All decks'} – Study – Editgoo Flashcards`;
  startQueue();
})();
