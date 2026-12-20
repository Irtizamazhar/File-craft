# Text Compare – Find Differences Between Texts

Text compare tool that finds the differences between two texts and highlights added and removed lines, words or characters.

## Main features
- Compare two texts by **lines**, **words** or **characters**.
- Green marks added text, red marks removed text; changed lines also show the changed words.
- **Side by side** or **Inline** view. Long runs of unchanged lines are folded and can be expanded.
- **Ignore case** and **Ignore whitespace** options.
- Counts of what changed (for example `+3 lines −2 lines`), or a clear "identical" message.
- **Swap** and **Clear** buttons; open or drag and drop text files (up to 10 MB) into either box.
- **Copy diff** copies a unified diff (the `---`/`+++`/`@@` format used by Git); **Copy HTML** copies the coloured result as HTML (rich text for email and documents, HTML source for code editors).
- Quick mode in the toolbar popup: paste two short texts and see the differences at once, then continue in the full page.
- The last texts and options are remembered on this device.

## How to use
1. Click the Editgoo Text Compare icon in the toolbar.
2. Paste the original and the changed text. The differences appear below.
3. Click **Open full compare** for the full page with all options, or use the page directly.
4. Choose Lines, Words or Characters and Side by side or Inline; tick the ignore options if needed.
5. Use **Copy diff** or **Copy HTML** to share the result. Press Ctrl+Enter to compare again.

## Permissions
| Permission | Why it is needed |
|---|---|
| `storage` | Remembers your last two texts and options on this device so you can continue later. **Clear** removes the saved texts. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not access any website, tab or browsing data.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below and has no analytics or tracking. Your texts are stored only in this browser's local extension storage.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Very large or completely different texts can take long to compare; after a few seconds the tool stops and suggests comparing by lines or in smaller parts. Texts over 300,000 characters are compared only when you click **Compare**.
- Word mode splits text on spaces and punctuation; languages written without spaces (such as Chinese or Japanese) compare better in Characters mode.
- In Lines mode a missing line break at the very end of a text is not shown as a difference.
- With **Ignore whitespace**, changes that consist only of spaces, tabs or blank lines are not shown, and the copied diff leaves them out too, so it is meant for reading rather than for applying as a patch.
- Only plain text files can be opened (no Word or PDF files).

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: quick compare in the toolbar popup.
- `pages/compare.html`, `pages/compare.css`, `pages/compare.js`: full compare page.
- `js/diff-core.js`: diff model, statistics and unified diff; `js/diff-render.js`: views and HTML export; `css/diff.css`: diff styles.
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party: jsdiff (`diff`) 9.0.0, BSD-3-Clause, `lib/diff.min.js` (licence in `lib/LICENSES/jsdiff-LICENSE.txt`).
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license).
