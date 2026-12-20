# Full Page Screenshot – Screen Capture & Editor

Full page screenshot tool: capture the visible screen, a selected area or the whole page, mark it up and save as PNG, JPG or PDF.

## Main features
- **Visible part:** captures what is on the screen in the current tab.
- **Select area:** drag a box on the page to capture just that part. Esc cancels.
- **Full page:** scrolls the page one screen at a time, captures each screen and joins the pieces into one tall image. Fixed and sticky elements (headers, cookie bars) appear only once, at the top. The scroll position and the page are put back afterwards.
- **Very long pages:** an image can be at most 16,384 pixels tall, so longer captures are split into several images (Part 1, Part 2 …). The editor says so. Captures stop after 3 parts (49,152 device pixels).
- **Editor** (opens in a new tab): arrow, box, blur (pixelates the area, for hiding names, emails or numbers) and text, with 6 preset colours and a custom colour, a size slider, and undo/redo (Ctrl+Z, Ctrl+Y). Tool keys: A arrow, B box, P blur, T text.
- **Save** as PNG, as JPG (quality 50–100%) or as PDF (one page per part). **Copy** puts a PNG on the clipboard.
- **Keyboard shortcuts:** Alt+Shift+1 visible part, Alt+Shift+2 select area, Alt+Shift+3 full page. You can change them at `chrome://extensions/shortcuts`. If another extension already uses a key, Chrome leaves it unset, and the popup only shows the shortcuts that are actually set.

## How to use
1. Open the page you want to capture and click the Editgoo Screenshot icon.
2. Choose **Visible part**, **Select area** (then drag a box on the page) or **Full page**. During a full-page capture the page scrolls by itself and the icon shows the progress. Don't switch tabs until the editor opens.
3. In the editor, choose a tool and drag on the image. For text, click where it should go, type, then press Enter.
4. Click **PNG**, **JPG** or **PDF** to save the screenshot, or **Copy** to paste it somewhere else. PNG and JPG save the part on screen. PDF has every part.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the extension capture the current tab, only after you click its icon or press one of its shortcuts. |
| `scripting` | Shows the area-selection box, and scrolls the page and hides fixed headers during a full-page capture, only when you ask. |
| `storage` | Remembers your editor settings (tool, colour, size, JPG quality) on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension cannot see any site until you click its icon or press a shortcut. It does not read text, form data or browsing history.

## Privacy
Screenshots never leave your computer. No analytics. A new capture is passed to the editor through the browser's local database (IndexedDB) on this device. Each new capture deletes captures that are more than 24 hours old and keeps only the 6 newest.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome does not let extensions capture its own pages (`chrome://`), other extensions' pages or the Chrome Web Store. On those pages the popup says so. Local files work only after you turn on "Allow access to file URLs" for the extension.
- Full-page capture follows the main page scroll. Content that scrolls inside its own box (some web apps, chat windows, maps) is captured only as far as it is visible. Pages that load more content as you scroll (infinite feeds) stop at a fixed length, and animations or videos can look different from one screen to the next.
- Some pages change their layout when they scroll (headers that shrink or elements that animate in). These can look slightly different in the joined image.
- The tab must stay visible while a full-page capture runs. Chrome allows about 2 captures a second, so a long page takes a few seconds (about 15 seconds for 23 screens).
- Your marks can't be moved or edited once drawn. Use undo instead. Reloading the editor tab removes them, because only the original capture is stored.
- Copy needs clipboard access. If Chrome blocks it, use PNG instead.

## Files and libraries
- `background.js`: capture modes, joining the screens on an OffscreenCanvas, splitting into parts, opening the editor.
- `content/area.js`: the drag-to-select overlay (shadow DOM, removed before the capture).
- `content/fullpage.js`: measures, scrolls and restores the page and hides fixed elements during a full-page capture.
- `js/idb.js`: hand-off of captures to the editor through IndexedDB (24-hour/6-item cleanup).
- `js/pdf.js`: a small PDF writer of our own (one JPEG image per page, DCTDecode). No library is used.
- `pages/editor.html`, `pages/editor.css`, `pages/editor.js`: the editor.
- `popup.html`, `popup.css`, `popup.js`: the popup.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
- No third-party libraries.
