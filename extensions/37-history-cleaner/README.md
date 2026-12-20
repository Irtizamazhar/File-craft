# History Cleaner – Clear Browsing History

History cleaner to clear browsing history by site or time range, search and delete pages, keep chosen sites and auto clean.

## Main features
- Delete the history of the site you are on with two clicks.
- Delete history by site (subdomains included) or by time: last hour, 24 hours, 7 days, 4 weeks, all time or a custom range, with a count before you confirm.
- Search your history by word or site, tick pages and delete only those.
- Keep list: sites that time-range cleaning and the schedule never delete.
- Scheduled cleanup (off by default): delete history older than 1, 7, 14, 30 or 90 days, except kept sites.
- Asks for history access only when you first use it; you can remove the access again at any time.

## How to use
1. Click the Editgoo icon and press **Allow access to history** (Chrome asks you to confirm).
2. **Clean** tab: delete this site's history, pick a time range, or type a site. Destructive buttons need a second click to confirm.
3. **Search** tab: type a word, tick the pages you want gone, then **Delete selected**.
4. **Settings** tab: add sites to keep and turn on scheduled cleanup if you want it.

## Permissions
| Permission | Why it is needed |
|---|---|
| `history` (optional) | Asked only when you press "Allow access to history". Needed to search and delete history entries. You can remove it from the Settings tab. |
| `activeTab` | Lets the popup see the address of the current tab when you click the icon, to offer "delete this site". |
| `alarms` | Runs the scheduled cleanup every 6 hours while Chrome is open (only when you turned it on). |
| `storage` | Saves your keep list and schedule settings on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

Not accessed: the extension does not read page content, cookies, passwords or downloads, and it never sends your history anywhere.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Your history is only read to show and delete entries in the popup. Only your settings (keep list, schedule, time of the last scheduled run and how many pages it deleted) are stored, with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome can delete visits by time only for all sites at once. When your keep list has sites, time-range cleaning removes the other pages one by one, including their older visits.
- With a keep list, the schedule only removes pages whose last visit is older than the limit, so pages you also visited recently stay in history.
- Scheduled cleanup only runs while Chrome is open (at start-up and every 6 hours). It cannot run while Chrome is closed.
- Deleted history cannot be restored. Chrome's history on other devices is changed only if Chrome sync deletes it there too.
- The site search uses Chrome's word-based history search first and falls back to scanning up to 50,000 entries.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: the cleaner UI.
- `js/cleaner.js`: search and delete helpers shared by the popup and the service worker.
- `background.js`: scheduled cleanup (alarm and browser start).
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
