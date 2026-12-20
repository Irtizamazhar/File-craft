# Broken Link Checker – Find Dead Links

Broken link checker that tests every link on a page, finds dead and redirected links, and exports a CSV or HTML report.

## Main features
- Collects every link on the current page (and, if you tick the option, every image) and checks each address once, 6 at a time, in a report tab with a progress bar.
- **Broken**: HTTP 4xx/5xx answers, addresses that cannot be reached (DNS error, refused connection, certificate problem) and links with no answer within 15 seconds.
- **Redirected**: links that end on another address, with the final URL, so you can update them.
- **OK**: links that answer normally. The time each check took is shown.
- Email, phone, `javascript:` and same-page `#` links are listed as skipped.
- Filters (Broken, Redirected, OK, Reachable, Skipped), search, re-check one link, the broken ones or all.
- Export the results as CSV or as a standalone HTML report.
- Clear explanation of what the browser can and cannot see for sites the extension has no access to.

## How to use
1. Open the page you want to check and click the Editgoo Link Checker icon.
2. Optionally tick "Also check images", then click "Check links on this page". A report tab opens and the checks start.
3. For exact status codes on every site, click "Allow checking all sites" (in the popup or the report) and accept Chrome's prompt, or allow only the page's own site.
4. Use the filters, re-check links after fixing them, and export the report.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Reads the links of the page you are on, only after you click the toolbar icon. |
| `scripting` | Runs the read-only script that collects the links in that tab. |
| `storage` | Keeps the "Also check images" choice, and passes the link list to the report tab (session storage, cleared when the browser closes). |
| Optional: access to all sites (`<all_urls>`) | Asked only when you click "Allow checking all sites" (or "Only this site"). It lets the report read the status code and redirect of each link you check. You can turn it off again in the popup or in Chrome's extension settings. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

Without the optional access the extension still works, but Chrome hides status codes from other sites (see Known limitations). The extension never reads the content of the checked pages, other tabs, your history or your cookies.

## Privacy
Checks are made from your browser directly to the linked addresses, without cookies (`credentials: 'omit'`), and only for links on the page you choose to check. Nothing is sent to Editgoo or anyone else; there are no analytics and no tracking. The link list lives in session storage until the browser is closed; exported reports are saved only where you choose.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Without access to a site, Chrome only lets the extension know whether the server answered ("Reachable, status hidden") or not (network error). A missing page (404) on such a site looks reachable. Allow access for exact results.
- Checks are made without your cookies, so links to pages that need a login may show as redirected (to a login page) or broken (401/403).
- Some sites block automated requests or limit their rate, and answer 403, 429 or 503 even though the page works in a normal visit. Re-check later, or open the link to confirm.
- A HEAD request is tried first; when a server refuses it (400, 403, 404, 405, 429, 501), a GET request is made and only its status is read.
- Only links present in the page when you click the button are checked (not links added later by scripts or behind menus). At most 5,000 links and 7,000 addresses in total (links plus images) per check.
- Same-page `#anchor` links are not verified.
- Chrome does not allow extensions on `chrome://` pages, other extensions, or the Chrome Web Store.

## Files and libraries
- `manifest.json`: extension manifest (Manifest V3).
- `popup.html`, `popup.css`, `popup.js`: the toolbar popup (collects links, manages the optional access).
- `pages/report.html`, `pages/report.css`, `pages/report.js`: the report tab that runs the checks.
- `js/check.js`: de-duplication, skip rules, result classification, CSV and HTML report (no DOM, unit tested).
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit and logo.
- `icons/`: Editgoo extension icons.
- Third-party libraries: none. Interface glyphs (re-check, open) are inline SVGs from Lucide (ISC license, `lib/LICENSES/lucide-LICENSE.txt`).
