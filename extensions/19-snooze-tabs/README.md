# Snooze Tabs – Reopen Tabs Later

Snooze Tabs closes a tab for now and reopens it later today, tomorrow, next week or at any date and time you pick.

## Main features
- Snooze the current tab with one click: Later today (+3 hours), This evening, Tomorrow, This weekend (Saturday morning), Next week (Monday morning). Each button shows the exact time.
- Pick any date and time with the custom picker.
- The tab closes and comes back by itself at the chosen time, in the background, with a notification (click it to go to the tab).
- Snoozed list: see every snoozed tab with its reopen time, reopen it now, change its time or delete it.
- Right-click menu: **Snooze this link** (snoozes a link without opening it) and **Snooze this tab**.
- Tabs whose time passed while Chrome was closed reopen when Chrome starts again.
- Settings: when mornings and evenings start, how long "Later today" is, and notifications on or off.

## How to use
1. On the page you want to read later, click the Editgoo Snooze Tabs icon.
2. Click a preset (for example **Tomorrow**) or pick a date and time and click **Snooze**. The tab closes.
3. Open **Snoozed** in the popup to see, change or reopen your snoozed tabs. At the chosen time the tab opens again in the background.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Reads the address and title of the tab you are on, only when you click the toolbar icon or the right-click menu, so it can be saved and closed. |
| `storage` | Saves your snoozed tabs (address, title, icon, reopen time) and settings on this device. |
| `alarms` | Wakes the extension at the reopen time. |
| `notifications` | Tells you when a snoozed tab is back (can be turned off in Settings). |
| `contextMenus` | Adds "Snooze this link" and "Snooze this tab" to the right-click menu. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension cannot see your other tabs, page content, cookies or browsing history, and it injects nothing into web pages.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Snoozed tabs and settings are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Only web pages (`http` and `https`) can be snoozed. A snoozed tab reopens as a fresh page: scroll position, form input and the tab's back history are not kept.
- Tabs reopen only while Chrome is running. If Chrome is closed at the reopen time, the tab opens the next time Chrome starts. If the computer is asleep, it opens when the computer wakes up.
- Times use this computer's clock and time zone.
- Snoozing the last tab of a window opens a new tab first, so the window stays open.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `background.js`: service worker for alarms, reopening, notifications and the right-click menu.
- `js/snooze.js`: preset times, date formatting and the snoozed-tab store (shared by the popup and the service worker).
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none. UI icons are inlined from Lucide (ISC license).
