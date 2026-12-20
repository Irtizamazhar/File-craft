# Session Manager – Save & Restore Tabs

Session Manager saves your tabs and windows as named sessions, auto-saves them and restores them later with their tab groups.

## Main features
- Save the current window or all windows as a named session: addresses, titles, pinned tabs, tab groups (name and colour) and window size and position.
- Restore a whole session into new windows, a single window of it, or a single tab.
- Rename a session, replace it with the tabs open now ("update"), or delete it.
- Auto-save: all windows are saved every few minutes (1, 5, 10 or 30, or off) and a few seconds after your tabs change. The last 5 auto-saves are kept; identical snapshots are not repeated.
- After a crash or restart: when Chrome starts, the last auto-save is kept as "Before last close", the toolbar icon shows a badge and the popup offers **Restore previous session**.
- Optional unloaded restore: restored tabs stay unloaded until you click them, which saves memory.
- Export all saved sessions as JSON (a backup you can import again) or export a plain list of URLs. Import a JSON backup (checked and cleaned before it is added).

## How to use
1. Click the Editgoo Sessions icon. Type a name (optional) and click **Save this window** or **Save all windows**.
2. Later, click **Restore** next to the session. Use **Show tabs** to open one window or one tab.
3. Open **Auto-saves** to restore an automatic snapshot, or click the save icon to keep it as a named session.
4. In **Settings**, choose the auto-save interval, turn on unloaded restore, and export or import backups.

## Permissions
| Permission | Why it is needed |
|---|---|
| `tabs` | Reads the address and title of your tabs so they can be saved, and opens them again when you restore. Tab data never leaves your device. |
| `tabGroups` | Saves and recreates tab group names and colours. |
| `storage`, `unlimitedStorage` | Keeps your sessions and auto-saves on this device, without the normal 10 MB limit for people with many tabs. |
| `alarms` | Runs the periodic auto-save. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read page content, cookies, form data or your browsing history, and it injects nothing into web pages. Private (incognito) windows are never saved.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Sessions are stored locally with `chrome.storage.local`; exports are files you save yourself.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Restored tabs load as fresh pages: back history, scroll position and typed form text are not restored.
- Chrome refuses to open some addresses from an extension (for example some `chrome://` pages, or `file://` pages without file access); they are skipped and the number is shown.
- "Restore after crashes" relies on the last auto-save: changes made in the last few seconds before a crash may be missing. With auto-save off there is no "Before last close".
- Window positions are restored as saved; a window that was full screen comes back maximised. If the saved position is outside your current screens, Chrome places the window itself.
- Pinned tabs cannot be in a tab group (Chrome rule).

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `background.js`: service worker for auto-save, the "Before last close" snapshot and restoring.
- `js/session-core.js`: capture, restore, export and import validation (shared by the popup and the service worker).
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none. UI icons are inlined from Lucide (ISC license).
