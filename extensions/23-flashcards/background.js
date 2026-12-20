/* Flashcards service worker: the "Make flashcard from selection" right-click item.
   Chrome passes only the selected text, so the extension never reads the page. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/fc-core.js', 'js/store.js');

const MENU_ID = 'fc-make-card';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ID, title: 'Make flashcard from selection', contexts: ['selection'] });
  });
});

/** Creates a card in the Inbox deck: "term – definition" / "term: definition" is split, otherwise the back is empty. */
async function handleMenuClick(info) {
  if (info?.menuItemId !== MENU_ID) return null;
  const { front, back } = FC.splitSelection(info.selectionText);
  if (!front) return null;
  const { decks } = await FCS.load();
  const deck = decks.find((d) => d.id === FCS.INBOX.id) || await FCS.ensureDeck(decks, FCS.INBOX.name);
  const card = FC.newCard({ front: front.slice(0, 2000), back: back.slice(0, 4000), deckId: deck.id, tags: ['clipped'] });
  await FCS.saveCard(card);
  try {
    await chrome.action.setBadgeBackgroundColor({ color: back ? '#16813b' : '#9a5b00' });
    await chrome.action.setBadgeText({ text: '+1' });
    setTimeout(() => chrome.action.setBadgeText({ text: '' }).catch(() => {}), 2500);
  } catch { /* cosmetic */ }
  return card;
}

chrome.contextMenus.onClicked.addListener((info) => { handleMenuClick(info).catch((err) => console.warn('Flashcards:', err)); });
self.handleMenuClick = handleMenuClick;
