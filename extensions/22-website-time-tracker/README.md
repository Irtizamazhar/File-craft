# Website Time Tracker – Screen Time & Limits

Website time tracker that shows your screen time per site with daily and weekly charts, plus optional daily limits.

## Main features
- Counts the time you spend on each website (by host name, `www.` removed) in the active tab.
- Counts only while a Chrome window is focused and you have used the mouse or keyboard in the last 60 seconds. A tab that is playing sound (a video, a call) keeps counting while you watch; a locked screen always stops the count.
- **Today**: total screen time and the sites you used, with bars.
- **Week**: a bar chart of the last 7 days, the daily average and the top sites of the week.
- **Daily limits**: minutes per day for any site (a limit on `youtube.com` also covers `m.youtube.com`). When the limit is reached you get a notification and the site's open tabs, and any new visit, show an Editgoo "limit reached" page until midnight. From that page you can raise or remove the limit and continue.
- History kept for 30, 90 (default), 180 or 365 days; older days are deleted automatically.
- Export everything as CSV (date, website, seconds, minutes), pause tracking, or delete all data.

## How to use
1. Install the extension and browse as usual; tracking starts by itself.
2. Click the Editgoo Time Tracker icon to see Today and Week.
3. In Limits, type a site (the current one is filled in), the minutes per day, and click "Set limit".
4. In Settings, pause tracking, choose how long to keep history, export a CSV or clear the data.

## Permissions
| Permission | Why it is needed |
|---|---|
| `tabs` | Reads the address of the active tab to know which website you are on, and sends tabs of a site over its limit to the "limit reached" page. Chrome describes this as "Read your browsing history". The extension only keeps host names and total time per day, on this device; it never stores full addresses, page titles or page content. |
| `idle` | Stops counting when you have been away from the keyboard and mouse for 60 seconds, or when the screen is locked. |
| `alarms` | Saves the running time every minute and checks limits on time (service workers cannot keep timers). |
| `notifications` | Tells you when a daily limit is reached. |
| `storage` | Keeps your time per site, limits and settings on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension cannot read page content, form fields, passwords or cookies, and it does not inject anything into pages.

## Privacy
All data (host name and milliseconds per day, your limits and settings) is stored in `chrome.storage.local` on your device. None of it is sent anywhere: no analytics, no tracking. The CSV export is saved only where you choose. "Clear all data" deletes the recorded time.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Time is tracked per host name. Different sections of one site are added together; subdomains are listed separately (limits cover subdomains).
- The idle check uses Chrome's system idle state (60 seconds without input). Reading a long article without touching the mouse or keyboard stops the count after 60 seconds unless sound is playing.
- Chrome cannot tell which of several visible windows you are looking at; the active tab of the last focused Chrome window is counted.
- Time is saved at least once a minute; if Chrome or the computer stops suddenly, up to the last minute can be lost. After sleep, at most 2.5 minutes are counted for the gap.
- Limits redirect tabs of the site to the limit page; they are a self-control aid, not parental control (they can be changed or the extension can be removed).
- `chrome://` pages, the new tab page, extension pages and local files are not counted.

## Files and libraries
- `manifest.json`: extension manifest (Manifest V3).
- `background.js`: service worker that tracks time, saves it and enforces limits.
- `popup.html`, `popup.css`, `popup.js`: Today, Week (canvas chart, no library), Limits and Settings.
- `pages/limit.html`, `pages/limit.css`, `pages/limit.js`: the "limit reached" page.
- `js/time-utils.js`: day keys, midnight splitting, host names, totals, pruning and CSV rows (no DOM, unit tested).
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit and logo.
- `icons/`: Editgoo extension icons.
- Third-party libraries: none. The hourglass and trash glyphs are inline SVGs from Lucide (ISC license, `lib/LICENSES/lucide-LICENSE.txt`).
