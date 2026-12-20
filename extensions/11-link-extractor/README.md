# Link Extractor – Grab All Links from a Page

Link extractor that lists every link on a page, filters internal and external links, and copies or exports them to CSV.

## Main features
- Lists every link on the current page (`<a href>` and image-map `<area href>`), with the full address, the link text (or its `aria-label`, `title` or image `alt`) and the `rel` value.
- Sorts links into Internal (same site, `www.` and subdomains included), External, and Other (email, phone, same-page `#` links and other schemes such as `javascript:`), with a count for each.
- Search box that matches the address or the link text.
- "Remove duplicates" (on by default) shows each address once with the number of times it appears; turn it off to see every occurrence.
- Marks `nofollow` links.
- Optional "Include frames" also reads links inside frames that Chrome lets the extension access.
- Copy the links shown (after filters and search), copy all links, or copy one link.
- Export the links shown to a CSV file (url, text, type, rel, nofollow, occurrences) that opens in Excel, Google Sheets or LibreOffice.

## How to use
1. Open the web page whose links you want.
2. Click the Editgoo Link Extractor icon in the toolbar. The links are read straight away.
3. Use the All / Internal / External / Other tabs and the search box to narrow the list.
4. Click "Copy shown", "Copy all" or "CSV". Click a link to open it in a new tab, or the copy icon to copy just that one.
5. If the page changed (for example more items loaded), click the refresh icon in the header to scan again.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the extension read the page you are on, only after you click its toolbar icon, and only for that tab. |
| `scripting` | Runs the small link-reading script in that tab when you open the popup. The script only reads links; it changes nothing on the page. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `storage` | Remembers the result of the account check on this device. |

The extension does not read other tabs, your browsing history, cookies, form fields or passwords. It has no access to any site until you click its icon on that site.

## Privacy
Everything runs on your device. The links are read from the page into the popup and are not stored or sent anywhere. The extension has no analytics or tracking and makes no network requests except the account check below (opening a link you click opens it in a new tab, as usual).

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome does not allow extensions on `chrome://` pages, other extensions, or the Chrome Web Store. Local `file://` pages work only if you turn on "Allow access to file URLs" for the extension.
- Internal/external uses a built-in rule for site names (it knows `www.`, subdomains and common country endings such as `.co.uk` or `.com.pk`), not the full Public Suffix List. Rare hosting domains shared by many sites (for example `user.github.io`) are counted as one site.
- Only links that exist in the page when you open the popup are read. Links added later (infinite scroll, menus built on click) appear after you click the refresh icon.
- Links created by scripts without an `href` (for example buttons that navigate with JavaScript) cannot be detected.
- "Include frames" only reads frames Chrome gives access to; frames from other sites are skipped.
- The popup shows at most 500 rows at a time for speed; copy and CSV always include every matching link. Pages with more than 20,000 links are cut at 20,000.

## Files and libraries
- `manifest.json`: extension manifest (Manifest V3).
- `popup.html`, `popup.css`, `popup.js`: the toolbar popup.
- `js/links.js`: link classification, de-duplication, filters and CSV rows (no DOM, unit tested).
- `content/collect-links.js`: read-only script injected into the current tab to collect its links.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit and logo.
- `icons/`: Editgoo extension icons.
- Third-party libraries: none. Interface glyphs (refresh, copy, download, search) are inline SVGs from Lucide (ISC license, `lib/LICENSES/lucide-LICENSE.txt`).
