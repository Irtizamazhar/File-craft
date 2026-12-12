# Flashcards – Study with Spaced Repetition

Flashcards with spaced repetition: make cards from selected text, study with SM-2 scheduling and import or export CSV.

## Main features
- Decks of cards with a front, a back and tags. Add cards in the popup (quick add) or on the manage page; edit, move, search and delete them.
- **Make flashcard from selection**: right-click selected text on any page. "term – definition" or "term: definition" is split into front and back; otherwise the selection becomes the front and the card is marked "needs an answer" until you add the back. New cards go to the Inbox deck.
- Spaced repetition with SM-2 (starting ease 2.5): after you see the answer, rate it **Again**, **Hard**, **Good** or **Easy**. Each button shows when you will see the card next. Good cards come back after 1 day, then 6 days, then the interval times the ease.
- Study page with due reviews first, then up to 20 new cards per session, a progress bar, a session summary and keyboard shortcuts (Space/Enter show the answer, 1–4 rate it).
- Due and new counts per deck in the popup.
- CSV import with a preview (columns `front,back,deck,tags`, header row detected, quoted fields with commas, quotes and line breaks supported, duplicates skipped) and CSV export of one deck or all cards.

## How to use
1. Click the Editgoo Flashcards icon. Type a front and back under **Quick add** and click **Add card**, or right-click selected text on a page and choose **Make flashcard from selection**.
2. Click **Study** next to a deck (or **Study all decks**). Press Space to see the answer, then 1 (Again), 2 (Hard), 3 (Good) or 4 (Easy).
3. Open **Import / export** (or the layers button) to manage decks and cards, add answers to clipped cards, and import or export CSV files.

## Permissions
| Permission | Why it is needed |
|---|---|
| `storage` | Saves your decks, cards and study progress on this device. |
| `unlimitedStorage` | Large decks can exceed the default storage quota. |
| `contextMenus` | Adds "Make flashcard from selection" to the right-click menu. Chrome passes only the selected text. |

The extension has no host permissions: it cannot read or change web pages, and it does not access your tabs, history or cookies.

## Privacy
All cards and review history are stored only on this device with `chrome.storage.local`. Nothing is uploaded or shared, there is no account, no analytics and no tracking, and the extension makes no network requests. CSV files are read and written locally.

## Known limitations
- Cards are text only (no images or audio, no formatting).
- Cards are kept in this Chrome profile; use CSV export to back them up or move them. Uninstalling the extension deletes them.
- "Again" shows a card again a few cards later in the same session (and it counts as due today); there are no configurable learning steps.
- Chrome passes selected text to context-menu items without its line breaks.
- CSV import expects UTF-8 text with comma separators (semicolon-separated files are not detected).

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: counts, decks and quick add.
- `pages/study.html`, `study.js`: study session. `pages/manage.html`, `manage.js`: decks, cards, CSV import/export. `pages/pages.css`: page styles.
- `js/fc-core.js`: SM-2 scheduling, CSV parser/writer, selection splitting (no DOM). `js/store.js`: storage.
- `background.js`: the right-click item.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license), inlined as SVG.
