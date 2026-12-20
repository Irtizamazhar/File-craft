# Sticky Notes – Add Notes on Any Web Page

Sticky notes for any web page: add, drag, resize and colour notes that stay on the page and are saved on your device.

## Main features
- Add sticky notes to any web page from the toolbar popup (**Add note to this page**).
- Drag a note by its top bar, resize it from the bottom-right corner, pick one of five colours, minimise it to its title bar, or delete it (a second click confirms when the note has text).
- Notes are saved automatically while you type, together with their position (in page coordinates), size, colour and time.
- Notes belong to the page address (without `#fragment` and common tracking parameters such as `utm_*`), and come back when you return:
  - when you click the Editgoo icon on that page (no extra permission), or
  - automatically, if you turn on **Show notes automatically** for that site or for all sites.
- The popup lists the notes of the current page (show one on the page, delete) and all notes on all pages (open the page, delete).
- Export all notes as JSON or Markdown.
- Notes are drawn in an isolated shadow root, so the page's styles cannot break them and they do not change the page layout. Single-page sites that change the address without reloading are followed.

## How to use
1. Open a web page and click the Editgoo Sticky Notes icon.
2. Click **Add note to this page** and start typing.
3. Move, resize, recolour or minimise the note on the page.
4. Next time, click the icon on that page to show its notes, or switch on **Show notes automatically** for the site.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Shows and adds notes on the tab you are on, only after you click the toolbar icon. |
| `scripting` | Puts the notes on that page. |
| `storage` | Saves your notes on this device (`chrome.storage.local`). |
| Optional: access to a site or all sites (`<all_urls>`, asked only when you switch on "Show notes automatically") | Lets the notes appear by themselves when you open those pages. You can switch it off at any time; the access is then removed. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

The extension does not read page content, your history or cookies. The page script only draws your notes on the page.

## Privacy
Notes, their page address and the page title are stored only on this device with `chrome.storage.local`. Nothing is uploaded or shared, and there is no analytics or tracking. Exports are normal file downloads.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Notes are tied to the exact page address. If a site shows the same content under different addresses, the notes stay with the address where you made them.
- Positions are in page pixels: on pages whose layout changes a lot with the window size, a note can end up next to different content.
- Notes are not shown on `chrome://` pages, the Chrome Web Store, other extensions, `file://` pages or inside embedded frames.
- Notes are plain text and are kept in this Chrome profile only (use export for a copy).

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: add notes, lists, export, automatic display switches.
- `content/notes.js`: draws, moves, resizes and saves the notes on the page.
- `background.js` + `js/site-access.js`: registers the page script for the sites you allowed (optional host access).
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license), inlined as SVG.
