# Clean Print – Print Web Pages Without Ads

Clean print for web pages: remove ads, menus and clutter, delete any part with a click, then print or save as PDF.

## Main features
- One click on the toolbar icon opens a small Clean Print toolbar at the top of the page (click the icon again to close it).
- **Auto clean** finds the main article and hides menus, headers, footers, sidebars, ads, forms, embedded frames, cookie banners, share bars, comments and fixed or sticky bars around it.
- **Click to delete**: point at any part of the page (it is outlined) and click to remove it. Links are not followed while this mode is on. Press Esc to stop.
- **Undo** brings back the last removal, step by step.
- **Remove images** hides pictures, videos and large graphics; click again to show them.
- **A− / A+** makes the text smaller or bigger (60% to 200%).
- **Print / Save as PDF** opens Chrome's print dialog; choose "Save as PDF" as the destination to create a PDF file. The Clean Print toolbar never appears in the printout.
- **Exit** (×) puts the page back exactly as it was.

## How to use
1. Open the page you want to print and click the Editgoo Clean Print icon.
2. Click **Auto clean**, then use **Click to delete** to remove anything else you do not want.
3. Adjust the text size or remove images if you like.
4. Click **Print / Save as PDF**. In the print dialog pick your printer, or "Save as PDF" to save a PDF.
5. Click × (or the toolbar icon again) to return to the normal page.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Gives access to the current tab only after you click the toolbar icon. |
| `scripting` | Adds the Clean Print toolbar to that tab. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `storage` | Remembers the result of the account check on this device. |

The Editgoo logo shown in the page toolbar is listed in `web_accessible_resources` so the page can display it. The extension has no access to other tabs or sites and does not read your browsing history.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below and has no analytics or tracking. Changes are made only to the page as displayed in your browser; nothing is saved.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome does not allow extensions on `chrome://` pages, other extensions, the Chrome Web Store or the built-in PDF viewer; the icon then shows a red "!" for a few seconds.
- Auto clean uses heuristics. On unusual layouts it can hide too much or too little: use Undo or Click to delete.
- Parts inside embedded frames from other websites cannot be removed one by one (Auto clean hides the whole frame).
- Elements a page adds later (for example after scrolling) are not cleaned automatically; click Auto clean again.
- The PDF is made by Chrome's own "Save as PDF" printer; the extension does not create PDF files itself.
- Reloading the page ends Clean Print mode.

## Files and libraries
- `manifest.json`, `background.js`: toolbar click handler.
- `content/clean-print.js`: the in-page toolbar and cleaning logic (injected only when you click the icon).
- `ui/`: Editgoo brand files and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license).
