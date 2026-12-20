# Case Converter – Uppercase, Lowercase & Title Case

Case converter for any text: switch to UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case or kebab-case.

## Main features
- Seven cases: UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case and kebab-case.
- Toolbar popup with a text box, one button per case, live character, word and line counts, Copy, Undo and Clear.
- If you select part of the text in the box, only that part is converted.
- When you open the popup, text you selected on the page is loaded into the box.
- Right-click menu **Convert case** on selected text and in text fields:
  - in text boxes and text areas the selection is replaced in place (Ctrl+Z still works); with nothing selected, the whole field is converted;
  - in rich-text editors (contenteditable) the selection is replaced;
  - ordinary page text cannot be edited, so the converted text is copied to the clipboard and a short notice appears.
- Title Case keeps short words (a, an, the, and, of, in, on, to…) lowercase except at the start or end of a title or after a colon or dash, and keeps acronyms and brand spellings such as NASA or iPhone.
- Sentence case capitalises the first letter of every sentence and line and keeps acronyms and the word "I".
- camelCase, snake_case and kebab-case split on spaces, punctuation, `_`, `-` and existing camel humps (`XMLHttpRequest` → `xml_http_request`) and work line by line.
- Works with accented letters (é, ü, ß…). Scripts without upper and lower case, such as Urdu or Arabic, are left unchanged.

## How to use
1. Click the Editgoo Case Converter icon in the toolbar.
2. Type or paste text (or select text on the page before opening the popup).
3. Click a case button, then **Copy text**. Use **Undo** to go back.
4. On a web page: select text, right-click, choose **Convert case** and pick a case.

## Permissions
| Permission | Why it is needed |
|---|---|
| `contextMenus` | Adds the **Convert case** item to the right-click menu. |
| `activeTab` | Lets the extension work on the current tab only after you click its icon or its menu item. |
| `scripting` | Runs the small converter in that tab to read the selected text and replace it. |
| `storage` | Keeps the text in the popup while the browser is open (`chrome.storage.session`, cleared when Chrome closes). |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension has no access to any site until you use it, does not read your browsing history, and never reads password fields.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below and has no analytics or tracking. Your text is only kept in session storage on this computer and is removed when the browser closes.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome does not allow extensions on `chrome://` pages, other extensions, the Chrome Web Store or the built-in PDF viewer, so the right-click menu does nothing there.
- Text inside frames from another website (for example some embedded editors) may not be reachable.
- In rich-text editors the converted text is inserted as plain text, so bold or links inside the selection are lost. Editors that draw text on a canvas (such as Google Docs) are not supported.
- Title Case and Sentence case follow English rules (small words, sentence ends). Abbreviations such as "e.g." may be treated as the end of a sentence.
- Password fields are never changed.

## Files and libraries
- `manifest.json`, `background.js`: service worker with the right-click menu.
- `js/convert.js`: the converters (shared by the popup, worker and page script).
- `content/apply-case.js`: injected only when you use the menu; replaces or copies the selection.
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license).
