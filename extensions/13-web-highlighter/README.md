# Web Highlighter – Highlight Text & Save Notes

Highlight text on any web page in five colours, add notes, find highlights again on your next visit and export them.

## Main features
- Highlight selected text in yellow, green, blue, pink or purple:
  - from the small colour bar that appears on the page after you select text (once the highlighter is active on the page; can be turned off in Settings),
  - from the toolbar popup (colour buttons at the top),
  - from the right-click menu (**Highlight with Editgoo** → colour),
  - with the keyboard shortcut **Alt+Shift+H** (uses the last colour; change the key at `chrome://extensions/shortcuts`).
- Highlights can cross paragraphs, links and other formatting: each text piece is wrapped in its own `<mark>`, the page structure is not changed otherwise.
- Click a highlight on the page to change its colour, add or edit a note, or remove it. A highlight with a note has a dotted underline and shows the note as a tooltip.
- Highlights are saved per page address (without `#fragment` and common tracking parameters such as `utm_*`) together with a little text before and after them. On your next visit they are found again by searching for that text, so they survive layout and ad changes.
- Highlights come back:
  - when you click the Editgoo icon on that page (no extra permission), or
  - automatically, if you switch on **Restore highlights automatically** for that site or for all sites.
- The popup lists this page's highlights in page order (show on the page, add/edit note, delete; highlights whose text is no longer on the page are marked "Not found on this page") and all pages with highlights (open the page, delete a page's highlights, delete everything).
- Export all highlights as Markdown, a self-contained HTML page, or JSON.

## How to use
1. Open a web page and select some text.
2. Click the Editgoo Highlighter icon and pick a colour (or right-click the selection, or press Alt+Shift+H).
3. After the first highlight, a colour bar appears whenever you select text on that page. Click a highlight to change its colour, add a note or remove it.
4. Next time, click the icon on that page to bring the highlights back, or switch on automatic restore for the site in **Settings**.
5. Use **All pages → Export** for a copy of everything.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Highlights and restores on the tab you are on, only after you click the icon, the right-click menu item or the shortcut. |
| `scripting` | Adds the highlighter to that page. |
| `storage` | Saves your highlights and settings on this device (`chrome.storage.local`). |
| `contextMenus` | Adds **Highlight with Editgoo** to the right-click menu when text is selected. |
| Optional: access to a site or all sites (`<all_urls>`, asked only when you switch on automatic restore) | Lets saved highlights come back by themselves when you open those pages. Switch it off at any time; the access is then removed. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

The extension does not read your history, cookies, passwords or form fields. On a page it only stores the text you highlight (plus up to 32 characters before and after it, to find it again), the page address and the page title.

## Privacy
Highlights, notes, page addresses and titles are stored only on this device with `chrome.storage.local`. Nothing is uploaded or shared, there are no analytics and no tracking. Exports are normal file downloads.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Highlights are found again by their text. If the page text changes (edited article, different language, content that loads much later), a highlight can be "Not found on this page"; it is kept, and you can delete it from the popup. The page is searched again 1.5 and 4 seconds after it is restored for content that loads late.
- If the same text with the same surrounding text appears several times, the first match is used.
- Text inside form fields, embedded frames, PDFs opened in Chrome's viewer and shadow DOM of web components cannot be highlighted.
- Highlighting does not work on `chrome://` pages, the Chrome Web Store, other extensions or `file://` pages.
- Without automatic restore, highlights are only shown after you open the popup (or use the menu or shortcut) on that page: Manifest V3 extensions without host access cannot run on page load.
- The colour bar on selection appears only on pages where the highlighter is active (after you used it there, or with automatic restore).

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: colour buttons, this page / all pages lists, export, settings and automatic restore switches.
- `content/highlighter.js`, `content/highlighter.css`: wraps highlights in `<mark>`, finds them again, colour bar and highlight toolbar (in a shadow root).
- `background.js` + `js/site-access.js`: right-click menu, keyboard shortcut, and the page script registration for the sites you allowed.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license), inlined as SVG.
