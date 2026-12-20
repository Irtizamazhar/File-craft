# SEO Meta Tags Viewer – Title, Headings & Schema

SEO meta tags viewer that shows the title, description, canonical, robots, headings, Open Graph, Twitter tags and schema.

## Main features
- **Overview**: page title and meta description with character counts and a length hint (title 30–60, description 70–160 characters), canonical URL (self-referencing, another URL, missing or conflicting), robots meta (and `googlebot`/`bingbot` metas), the `X-Robots-Tag` response header, a canonical sent in the HTTP `Link` header, language, charset, viewport, the hreflang list, word count and image alt-text counts.
- **Headings**: H1–H6 counts and an indented outline in page order, with warnings for a missing H1, several H1s, skipped levels (for example H2 followed by H4), empty headings, and headings hidden on the page.
- **Social**: every Open Graph and Twitter/X tag in a table, a preview of the share image, and a list of missing core tags (`og:title`, `og:description`, `og:image`, `og:url`, `og:type`, `twitter:card`).
- **Schema**: each JSON-LD block pretty-printed with its `@type` list (including `@graph` and nested types); invalid JSON is flagged with the parser error. Microdata `itemtype` values are listed with counts.
- Copy a plain-text report, or download it as JSON or CSV.

## How to use
1. Open the page you want to check.
2. Click the Editgoo SEO Meta icon in the toolbar. The page is read straight away.
3. Switch between Overview, Headings, Social and Schema.
4. Use "Copy report", "JSON" or "CSV" to save the results. The refresh icon reads the page again.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the extension read the page you are on, only after you click its toolbar icon, and only for that tab. |
| `scripting` | Runs the read-only script that collects the tags in that tab when you open the popup. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `storage` | Remembers the result of the account check on this device. |

The extension does not read other tabs, your browsing history, cookies, form fields or passwords.

## Privacy
Everything runs on your device and nothing from the page is stored or uploaded. To read the `X-Robots-Tag` header, the extension makes one extra request for the same page from inside that page, without cookies (the way a search engine crawler sees it); this request goes only to the site you are viewing. When a page declares a share image (`og:image`/`twitter:image`), the popup loads that image from the address the page gives, so you can see the preview. No analytics, no tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome does not allow extensions on `chrome://` pages, other extensions, or the Chrome Web Store. Local `file://` pages work only if you turn on "Allow access to file URLs"; the header check is skipped for them.
- The tags are read from the page as it is now in your browser, after its scripts ran. Search engines may see a different version if a site changes tags with JavaScript.
- The `X-Robots-Tag` check uses a request without cookies; pages that need a login may answer it with a redirect or an error, and some sites block such requests. In that case the header is shown as "Not available".
- Length hints count characters. Search engines cut titles and descriptions by pixel width, so the limits are guidance, not rules.
- Schema is checked for valid JSON and its types only. It is not validated against schema.org or Google's rich result rules. RDFa is not read.
- Word count counts the visible text of the whole page, including menus and footers.

## Files and libraries
- `manifest.json`: extension manifest (Manifest V3).
- `popup.html`, `popup.css`, `popup.js`: the toolbar popup.
- `js/seo.js`: length checks, canonical status, heading outline warnings, schema type lists and report rows (no DOM, unit tested).
- `content/collect-seo.js`: read-only script injected into the current tab to collect the tags.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit and logo.
- `icons/`: Editgoo extension icons.
- Third-party libraries: none. Interface glyphs (refresh, copy, download) are inline SVGs from Lucide (ISC license, `lib/LICENSES/lucide-LICENSE.txt`).
