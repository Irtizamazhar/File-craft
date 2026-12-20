# Multi Search – Search Many Sites at Once

Multi search tool: type one query and open results from several search engines and sites at once, each in its own tab.

## Main features
- Type one search and open the results of every selected site in its own tab, in the order of your site list.
- 27 ready-made sites in categories (web search, reference, video and images, code, shopping, news and social, maps). Tick the ones you want.
- Groups: one click selects a saved set of sites (Web, Research, Code, Shopping, Video, or your own). Save the current selection as a new group.
- Add your own sites with a search address that contains `%s` (for example `https://example.com/search?q=%s`). Edit or delete any site; restore the default sites at any time (your own sites are kept).
- The address is checked before saving: it must be an `http://` or `https://` address and contain `%s`. Your words are URL-encoded, so `&`, `#`, `+` and non-English letters are searched correctly.
- Open results in background tabs, in new tabs while switching to the first one, or in a new window.
- Safety limit: asks before opening more than 10 tabs (you can change the number). At most 50 tabs open at once.
- Right-click selected text on a page: **Multi Search for "…"** → your selected sites or one of your groups.
- Address bar keyword: type `ms`, a space and your search. Type `ms code: fetch api` to use the group named "Code".

## How to use
1. Click the Editgoo Multi Search icon in the toolbar.
2. Tick the sites you want (or click a group), type your search and press Enter.
3. To add a site, open **Sites & settings**, enter a name and the search address with `%s`, and click **Add site**.

## Permissions
| Permission | Why it is needed |
|---|---|
| `storage` | Saves your sites, groups and settings on this device. |
| `contextMenus` | Adds "Multi Search for …" to the right-click menu for selected text. Chrome passes only the selected text to the extension. |
| `omnibox` (manifest key, no permission prompt) | Enables the `ms` keyword in the address bar. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension has no access to other sites: it cannot read or change web pages, and it does not access your history, cookies or the addresses of your open tabs. It only creates new tabs with the search addresses you chose.

## Privacy
Your searches go directly from your browser to the sites you selected, exactly as if you had searched on each site yourself. The extension does not send your searches anywhere else, keeps no search history (only the last search is remembered until the browser closes, to prefill the popup), and has no analytics or tracking. Sites, groups and settings are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Each site's own privacy policy applies to the searches you send to it.
- Sites that need you to be logged in or that use a search form without an address (POST searches) cannot be added.
- The right-click menu and the address-bar keyword use the sites currently selected in the popup (or a group). When they would open more tabs than your limit, a confirmation page opens first.
- Site names are only labels in the extension; Editgoo is not affiliated with these sites.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: site selection, search box, site and group management, options.
- `js/engines.js`: default sites, URL building and validation, storage (shared by the popup, the confirm page and the service worker).
- `background.js`: opens the result tabs; right-click menu; address-bar keyword.
- `pages/confirm.html`, `confirm.js`, `confirm.css`: asks before a large search started from the menu or the address bar.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license), inlined as SVG.
