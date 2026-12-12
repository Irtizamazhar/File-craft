/* Flashcards storage (chrome.storage.local). Decks: "fc:decks" = [{ id, name, created }].
   Each card is its own key "card:<id>", so a review or a new card never rewrites the whole collection. */
(() => {
  'use strict';
  const FCS = {};
  FCS.CARD = 'card:';
  FCS.DECKS = 'fc:decks';
  FCS.INBOX = { id: 'inbox', name: 'Inbox' };

  /** { decks, cards }. Creates the "Inbox" deck the first time. */
  FCS.load = async () => {
    const all = await chrome.storage.local.get(null);
    let decks = Array.isArray(all[FCS.DECKS]) ? all[FCS.DECKS] : null;
    if (!decks || !decks.length) {
      decks = [{ ...FCS.INBOX, created: Date.now() }];
      await chrome.storage.local.set({ [FCS.DECKS]: decks });
    }
    const cards = Object.entries(all).filter(([k, v]) => k.startsWith(FCS.CARD) && v && v.id).map(([, v]) => v);
    return { decks, cards };
  };

  FCS.saveDecks = (decks) => chrome.storage.local.set({ [FCS.DECKS]: decks });
  FCS.saveCards = (cards) => chrome.storage.local.set(Object.fromEntries(cards.map((c) => [FCS.CARD + c.id, c])));
  FCS.saveCard = (card) => FCS.saveCards([card]);
  FCS.deleteCards = (ids) => chrome.storage.local.remove(ids.map((id) => FCS.CARD + id));

  /** Returns the deck with this name, creating it (and saving) if needed. */
  FCS.ensureDeck = async (decks, name) => {
    const clean = String(name || '').trim().slice(0, 60) || FCS.INBOX.name;
    let deck = decks.find((d) => d.name.toLowerCase() === clean.toLowerCase());
    if (!deck) {
      deck = { id: FC.newId('d'), name: clean, created: Date.now() };
      decks.push(deck);
      await FCS.saveDecks(decks);
    }
    return deck;
  };

  (typeof self !== 'undefined' ? self : globalThis).FCS = FCS;
})();
