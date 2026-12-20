# Quick Notes – Notepad in Your Browser

Quick notes in your browser: a simple notepad with tags, search, pinned notes and TXT or Markdown export.

## Main features
- Write notes in the toolbar popup. Text is saved automatically while you type (and when the popup closes).
- The first line of a note is its title. The list shows the title, a preview, tags and when it was last edited.
- Tags: add them as chips under the note (press Enter or comma), filter the list by tag, or type `#tag` in the search box.
- Search finds notes by any word in the text or the tags.
- Pin important notes to the top of the list.
- Delete a note and undo it within a few seconds.
- Export one note or all notes as plain text (`.txt`) or Markdown (`.md`). A single Markdown note gets a front-matter block (title, tags, dates); "all notes" Markdown has a heading and a `tags:` line per note.
- Right-click selected text on any page and choose **Add selection to Quick Notes** to save it as a new note (tagged `#clipped`, with a link to the page).
- The note you were editing opens again when you reopen the popup.

## How to use
1. Click the Editgoo Quick Notes icon in the toolbar.
2. Click **New note** and start typing. The first line becomes the title.
3. Add tags in the field under the note. Use the pin button to keep a note at the top.
4. Click **All notes** (or press Esc) to go back to the list. Search or click a tag chip to filter.
5. Use the download button in the header to export all notes, or the file button in the editor to export the open note.

## Permissions
| Permission | Why it is needed |
|---|---|
| `storage` | Saves your notes on this device (`chrome.storage.local`). |
| `unlimitedStorage` | Lets you keep many or long notes without hitting the default storage quota. |
| `contextMenus` | Adds the "Add selection to Quick Notes" item to the right-click menu. Chrome passes only the selected text and the page address to the extension. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension has no access to other sites and does not read or change web pages. It does not access your tabs, history or cookies.

## Privacy
Everything stays on your device. Notes are stored with `chrome.storage.local` and are never uploaded, synced to a server or shared. The extension has no analytics, no tracking and makes no network requests except the account check below. Exports are normal file downloads that you save yourself.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Notes are stored in this Chrome profile only. They are not synced between computers; use export to make a copy. Uninstalling the extension deletes the notes.
- Notes are plain text. Markdown is kept as written but is not rendered in the popup.
- Chrome passes selected text to context-menu items without its original line breaks, so a clipped multi-line selection is saved as one paragraph.
- Undo for a deleted note is available for about seven seconds and only while the popup stays open.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: the notepad (list and editor).
- `js/notes-core.js`: titles, search, sorting and TXT/Markdown export (no DOM, shared with the service worker).
- `background.js`: the right-click "Add selection to Quick Notes" item.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license), inlined as SVG.
