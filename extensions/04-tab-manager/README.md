# Tab Manager – Organize, Group & Save Tabs

Tab Manager lists all your open tabs so you can search, sort, group and close them, and save tab groups to restore later.

## Main features
- All tabs of all windows in one list, with icon, title, site, pinned mark and tab-group colour. Click a title to go to that tab.
- Search by title or address (every word must match).
- Sort by tab order, title, site or last used.
- Select tabs (or "All" shown) and close them, move them to a new window, or put them in a new tab group with a name and colour.
- Group by site: puts the tabs of the current window into one group per site (sites with two or more tabs).
- Ungroup a group with one click.
- Sites view: number of open tabs per site and "Close all" for a site, with a confirmation step.
- Save the current window, or a single tab group, as a named set (addresses, titles, pinned tabs, group names and colours). Restore it later: a window opens in a new window, a group is added to the window you are in, with its groups recreated.
- Full-page view for big tab lists (icon at the top right of the popup).

## How to use
1. Click the Editgoo Tab Manager icon in the toolbar.
2. Type in the search box to find a tab, or change the sort order.
3. Tick tabs and use **Group**, **New window** or **Close**. Click **Group by site** to tidy the current window.
4. In **Sites**, click **Close all** next to a site and confirm.
5. In **Saved**, click **Save this window** (or the save icon on a group header) and later **Restore**.

## Permissions
| Permission | Why it is needed |
|---|---|
| `tabs` | Reads the title and address of your open tabs to list, search and sort them, and closes or moves the tabs you choose. Tab data never leaves your device. |
| `tabGroups` | Creates, names, colours and reads tab groups. |
| `storage` | Keeps your saved windows and groups on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read page content, cookies or your browsing history, and it injects nothing into web pages.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Saved sets are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Restored tabs load as new pages: scroll position, form input and each tab's back history are not saved.
- Chrome refuses to open some addresses from an extension (for example some `chrome://` pages, or `file://` pages without file access); those tabs are skipped and the number is shown.
- Pinned tabs cannot be in a tab group (Chrome rule), so they are left out of new groups.
- Tab groups only exist inside one window: grouping tabs from several windows creates one group per window.
- "Last used" needs Chrome 121 or newer; older versions keep the tab order.
- Private (incognito) tabs are only listed if you allow the extension in incognito.

## Files and libraries
- `popup.html`: toolbar popup. `pages/manager.html`: the same manager in a full tab.
- `js/app.js`, `css/app.css`: the manager UI shared by both.
- `js/tabs-core.js`: search, sort, site grouping, saving and restoring (shared with the service worker).
- `background.js`: service worker that restores saved sets and moves tabs to a new window (work that would otherwise stop when the popup closes).
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none. UI icons are inlined from Lucide (ISC license).
