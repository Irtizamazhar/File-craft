# Duplicate Tab Closer – Remove Duplicate Tabs

Duplicate Tab Closer finds duplicate tabs, closes the extra copies in one click and can stop new duplicates from opening.

## Main features
- Finds tabs that show the same page and lists them in groups, with the copy that will be kept marked "Keep".
- Close selected: every extra copy is ticked by default; untick the ones you want to keep and close the rest.
- Keep one per URL: closes all extra copies in one click. You choose which copy stays: the tab you are on (or the one used last), a pinned copy, the first copy opened or the newest copy.
- Pinned tabs are never closed automatically (can be turned off).
- Matching rules you can change: ignore `#anchors`, ignore query strings (`?ref=…`), ignore `www.`, ignore a trailing slash, compare across all windows or only inside each window.
- Optional duplicate prevention: when a newly opened tab shows a page that is already open, the new tab closes and you go to the existing one. Optional notification when this happens.
- The toolbar icon shows the number of duplicate tabs (can be turned off).
- Click a tab title in the list to go to that tab.

## How to use
1. Click the Editgoo Duplicate Tabs icon in the toolbar. Duplicates are grouped by page.
2. Untick any copy you want to keep, then click **Close selected** – or click **Keep one per URL** to close every extra copy.
3. Open **Settings** to change how pages are compared, which copy is kept, and to turn on **Close new tabs that are already open**.

## Permissions
| Permission | Why it is needed |
|---|---|
| `tabs` | Reads the address and title of your open tabs to find duplicates, and closes the copies you choose. Tab data never leaves your device. |
| `storage` | Saves your settings on this device. |
| `notifications` (optional) | Only asked for when you turn on "Show a notification when this happens". |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

The extension does not read page content, cookies, passwords or your browsing history, and it injects nothing into web pages.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Settings are stored locally with `chrome.storage.local`; the list of tabs is only kept in memory while the popup is open.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Only web pages (`http`, `https`) and local files (`file://`) are compared. New tab pages and `chrome://` pages are never treated as duplicates.
- "The first copy opened" uses the order Chrome gives tabs during a browser session (Chrome does not expose when a tab was opened); after a restart it follows the order in which tabs were restored.
- Prevention only acts on newly opened tabs. A tab you navigate from one page to another is never closed (you would lose its back history), and neither are pinned tabs, private (incognito) tabs or the last tab of a window. Right after Chrome starts, prevention pauses for a few seconds so restored tabs are not closed.
- If the new duplicate opened in the background, it is closed without switching tabs.
- Private (incognito) tabs are only seen if you allow the extension in incognito, and they are never grouped with normal tabs.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `background.js`: service worker for the badge count and duplicate prevention.
- `js/dupes.js`: URL matching and grouping rules shared by the popup and the service worker.
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none. UI icons are inlined from Lucide (ISC license).
