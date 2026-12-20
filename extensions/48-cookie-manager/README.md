# Cookie Manager & Tracker Blocker

Cookie manager to view and delete a site's cookies, block third-party trackers, keep trusted sites and clean cookies at start-up.

## Main features
- View the cookies of the site you are on: name, domain, path, expiry and flags (Session, Secure, HttpOnly, SameSite). Values stay hidden until you click the eye.
- Delete one cookie or all cookies of the site (with a confirmation click), and filter cookies by name.
- Blocks requests to 154 known third-party tracker domains (plus 8 tracking-pixel addresses) with Chrome's built-in blocking. The list is our own (MIT licence): analytics, data brokers, ad measurement, session recording, social pixels and affiliate tracking.
- Count of trackers blocked on the current page and which ones.
- Turn tracker blocking off for one site (it stays on everywhere else) or everywhere.
- Auto-clean (off by default, only after a clear consent screen): delete the cookies of all sites except your keep list every time Chrome starts, or press "Delete cookies now".
- Keep list of sites whose cookies are never cleaned.

## How to use
1. Click the Editgoo icon on any website.
2. **Cookies** tab: press **View cookies** and accept Chrome's prompt (cookies permission + access to that site only). Delete single cookies or all of them.
3. Switch **Keep this site's cookies when cleaning** for sites where you want to stay signed in.
4. **Trackers** tab: see what was blocked, or allow trackers on a site that does not work.
5. **Auto-clean** tab: read the consent screen and turn on cleaning at start-up, or delete cookies now.

## Permissions
| Permission | Why it is needed |
|---|---|
| `declarativeNetRequest` | Lets Chrome block requests to the listed tracker domains. It does not give access to page content. |
| `activeTab` | Lets the popup read the current tab's address and its blocked-tracker count when you click the icon. |
| `storage` | Saves your keep list, allowed sites and switches on this device. |
| Optional: `cookies` + access to the current site | Asked only when you press "View cookies", for that site and its subdomains only. Needed to list and delete that site's cookies. |
| Optional: `browsingData` | Asked only when you turn on auto-clean or press "Delete cookies now". Used to delete cookies of all sites except the keep list. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

Not accessed: the extension never reads page content, history or passwords, and cookie values are never stored or sent; they are only shown on screen when you ask.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Only your settings (keep list, sites where trackers are allowed, switches, the time of the last clean) are stored with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Cookies can only be listed for sites you gave access to; the prompt covers the site and its subdomains (for example all of `*.example.com`).
- The site name is worked out with a built-in list of common country endings (like `.co.uk`); for unusual domains the access request may cover a little more than the site.
- Partitioned cookies (CHIPS) and cookies of other sites embedded in the page are not listed.
- Auto-clean runs when Chrome starts, not when you close a tab. Cookies are kept for the whole site of each kept entry (Chrome works by registrable domain).
- Tracker blocking works by domain: trackers served from a site's own domain are not blocked, and the list is smaller than community lists.
- Chrome limits how often the popup may read the blocked count; if it shows "–", reopen the popup a little later.

## Files and libraries
- `rules/trackers.json`: blocking rules (static declarativeNetRequest ruleset). `rules/README.md`: every listed domain by category and the list's MIT licence.
- `background.js`: tracker switch, per-site allow rules and auto-clean at start-up.
- `js/site.js`: site name and permission helpers.
- `popup.html`, `popup.css`, `popup.js`: cookies, trackers and auto-clean.
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
