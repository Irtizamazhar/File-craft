# Website Change Monitor – Page Change Alerts

Website change monitor that checks a page or one section on a schedule and alerts you with a word-by-word diff when it changes.

## Main features
- **Watch this page**: watches all readable text of the page (scripts, styles, hidden elements and navigation menus are left out).
- **Pick a section**: click any part of the page (a price box, a news list, a job table) and only that part is watched. Changes elsewhere on the page are ignored.
- Check interval per watch: every 15 minutes, 1 hour, 6 hours or 24 hours.
- On a change: a desktop notification, a count on the toolbar icon and an entry in the list. Clicking the notification opens the change viewer.
- Change viewer: added text in green, removed text in red and struck through, by words or by lines. Long unchanged parts are shortened (with a switch to show everything). The last 10 changes per watch are kept.
- "Check now" in the popup and in the change viewer.
- Optional **Use my login** per watch, for pages that only show content when you are signed in (off by default).
- Clear statuses: watching, no access, section not found, site error, with the reason.

## How to use
1. Open the page you want to watch and click the Editgoo Change Monitor icon.
2. Choose how often to check, then click **Watch this page**. Chrome asks once for access to that site, so the extension can download the page for scheduled checks. The first check saves a snapshot.
3. To watch only part of the page, click **Pick a section**, then click the part on the page (Esc cancels). Open the popup again and click **Watch this section**.
4. When something changes you get a notification. Click it, or **View changes** in the popup, to see what changed.
5. Use the trash button to stop watching a page.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Reads the address and title of the tab you are on, only after you click the toolbar icon. |
| `scripting` | Runs the section picker in that tab when you click **Pick a section**. |
| `storage` | Keeps your watches, the last snapshot of each and the last 10 changes on this device. |
| `alarms` | Runs the scheduled check of each watch. |
| `notifications` | Tells you when a watched page or section has changed. |
| `offscreen` | Reads the text of the downloaded page in a hidden extension page (Chrome's HTML parser); the page's own scripts never run. |
| Optional: access to the watched site | Asked per site when you add a watch (for example `https://news.example.com/*`). Needed to download that page for the scheduled checks. Never asked for sites you do not watch. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read other pages, your browsing history or your cookies.

## Privacy
Everything stays on your device: the watched addresses, snapshots and changes are kept in Chrome's local extension storage and are never sent to Editgoo or anyone else. Checks download the watched page directly from its site, without your cookies (signed out). Only if you tick **Use my login** for a watch does Chrome send that site's cookies with the check, so you see the signed-in version. The extension never reads or stores passwords, form fields or payment details.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Checks download the page's HTML and do not run its JavaScript. Content that a site builds with JavaScript after loading (many shops, dashboards and single-page apps) is not in the downloaded page: whole-page watches then miss it, and section watches report "section not found".
- Sites that block automated requests, show a captcha or need a login (without **Use my login**) can fail or show different text than you see in a tab.
- Section watches depend on the page layout. If the site redesigns the page, the picked section may no longer be found.
- Pages with changing parts (dates, counters, rotating adverts, "people also viewed") report a change on almost every check when watched as a whole page. Watch a section instead.
- Chrome runs scheduled checks only while the browser is open; a check that was due while Chrome was closed runs later.
- Snapshots keep up to 200,000 characters of text per watch. If the saved changes of all watches grow past about 8 MB, the oldest changes are deleted first.
- Very large differences may be shown by line instead of by word, or as old and new text, so the viewer stays responsive.

## Files and libraries
- `manifest.json`: extension manifest (Manifest V3).
- `background.js`: service worker for adding watches, scheduled checks, the toolbar count and notifications.
- `offscreen.html`, `offscreen.js`: read the watched text from downloaded pages with DOMParser.
- `popup.html`, `popup.css`, `popup.js`: watch this page or a picked section, and the list of watches.
- `pages/diff.html`, `pages/diff.css`, `pages/diff.js`: the change viewer.
- `js/monitor.js`: text extraction, whitespace clean-up, hashing and history (shared by the worker, the offscreen page, the picker and the pages).
- `content/picker.js`: the section picker injected into the current tab.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit and logo.
- `icons/`: Editgoo extension icons.
- `lib/diff.min.js`: jsdiff 9.0.0 (BSD-3-Clause, `lib/LICENSES/diff-LICENSE.txt`), 37 KB, used for the word and line diff.
- The refresh and trash glyphs are inline SVGs from Lucide (ISC license, `lib/LICENSES/lucide-LICENSE.txt`).
