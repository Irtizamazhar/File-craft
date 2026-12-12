'use strict';
/* Flashcards popup: due counts per deck, start studying, quick add, open the manage page. */
const $ = (sel) => document.querySelector(sel);

function openPage(path) {
  chrome.tabs.create({ url: chrome.runtime.getURL(path) });
  window.close();
}

async function render() {
  const { decks, cards } = await FCS.load();
  const all = FC.counts(cards);
  $('#stat-due').textContent = all.due;
  $('#stat-new').textContent = all.new;
  $('#stat-total').textContent = all.total;
  const studyable = all.due + all.new;
  $('#study-all').disabled = !studyable;
  $('#study-all').textContent = studyable ? `Study all decks (${Math.min(studyable, all.due + Math.min(all.new, FC.NEW_PER_SESSION))})` : 'Nothing to study right now';
  $('#needs').hidden = !all.needsAnswer;
  $('#needs-text').textContent = `${all.needsAnswer} card${all.needsAnswer === 1 ? ' needs' : 's need'} an answer before you can study ${all.needsAnswer === 1 ? 'it' : 'them'}.`;

  $('#decks').replaceChildren(...decks.map((deck) => {
    const c = FC.counts(cards.filter((card) => card.deckId === deck.id));
    return EG.el('div', { class: 'eg-list-item deck-row', dataset: { deck: deck.id } },
      EG.el('span', { class: 'deck-name eg-truncate', title: deck.name }, deck.name),
      EG.el('span', { class: 'deck-counts' },
        c.due ? EG.el('span', { class: 'eg-badge', title: 'Due today' }, `${c.due} due`) : null,
        c.new ? EG.el('span', { class: 'eg-badge eg-badge-ok', title: 'New cards' }, `${c.new} new`) : null,
        !c.due && !c.new ? EG.el('span', { class: 'eg-badge eg-badge-muted' }, c.total ? 'Done' : 'Empty') : null),
      EG.el('button', { type: 'button', class: 'eg-btn eg-btn-sm study-deck', disabled: !(c.due + c.new), onclick: () => openPage(`pages/study.html?deck=${encodeURIComponent(deck.id)}`) }, 'Study'));
  }));

  const select = $('#deck-select');
  const keep = select.value;
  select.replaceChildren(...decks.map((d) => EG.el('option', { value: d.id }, d.name)));
  select.value = decks.some((d) => d.id === keep) ? keep : decks[0].id;
}

$('#study-all').addEventListener('click', () => openPage('pages/study.html?deck=all'));
$('#open-manage').addEventListener('click', () => openPage('pages/manage.html'));
$('#manage-link').addEventListener('click', (e) => { e.preventDefault(); openPage('pages/manage.html'); });
$('#open-needs').addEventListener('click', () => openPage('pages/manage.html?filter=needs'));
$('#add-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const front = $('#front').value.trim();
  if (!front) { EG.toast('Write the front of the card first.', 'error'); $('#front').focus(); return; }
  await FCS.saveCard(FC.newCard({ front, back: $('#back').value, deckId: $('#deck-select').value }));
  $('#front').value = '';
  $('#back').value = '';
  $('#front').focus();
  EG.toast('Card added', 'ok');
  render();
});
$('#back').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#add-form').requestSubmit(); });

render();
