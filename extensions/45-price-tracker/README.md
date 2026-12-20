# Price Tracker – Price Drop Alerts

Price tracker that checks product pages on a schedule, keeps a price history and alerts you when a price drops.

## Main features
- "Track price" on a product page: the price is found automatically from JSON-LD Product offers, microdata `itemprop="price"`, `product:price:amount` / `og:price:amount` meta tags, or the visible price text (crossed-out "was" prices are skipped). You see the price and where it came from before saving.
- "Pick price": if the price is not found, or the wrong one is shown, click the price on the page yourself; the extension remembers that element (a CSS selector).
- Optional target price, and checks every 6, 12 or 24 hours.
- Notifications when the price is lower than at the last check, or when it reaches your target. Clicking a notification opens the product.
- Price history (up to 200 checks per product) with a small chart, the change since the last check, and the lowest price seen.
- "Check now", stop tracking, and a clear status for each product: last check time, or why the price could not be read.
- When a page cannot be read reliably, the product shows "Couldn't read the price" and no number is recorded, instead of saving a wrong price.

## How to use
1. Open a product page and click the Editgoo Price Tracker icon. The detected price is shown.
2. Optionally type a target price and choose how often to check, then click "Track price". Chrome asks once for access to that shop's site, which the scheduled checks need.
3. If the price is missing or wrong, click "Pick price", click the price on the page, then open the popup again and click "Track price".
4. Open the popup any time to see prices, changes and history; use the refresh icon to check now.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Reads the price on the page you are on, only after you click the toolbar icon. |
| `scripting` | Runs the read-only price detector, or the price picker you start, in that tab. |
| `storage` | Keeps your tracked products and their price history on this device. |
| `alarms` | Runs the scheduled checks (every 30 minutes it checks which products are due). |
| `notifications` | Price drop and target price alerts. |
| `offscreen` | Reads the price from the downloaded product page in a hidden extension page (Chrome's HTML parser); the page's own scripts never run. |
| Optional: access to the shop's site | Asked per site when you track a product there (for example `https://shop.example.com/*`). Needed to download that product page for the scheduled checks. Never asked for sites you do not track. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read other pages, your browsing history, cookies, accounts or payment details.

## Privacy
Checks download only the product pages you chose, directly from the shop, without your cookies (so you are not logged in). The prices, titles and addresses of tracked products are stored only in `chrome.storage.local` on this device. Nothing is sent to Editgoo or anyone else; there are no analytics and no tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Websites that cannot be monitored reliably: shops that build the price with JavaScript after the page loads (the downloaded HTML has no price), shops that need a login or show prices only to members, shops with bot protection or captchas (many large marketplaces block automated requests and answer 403, 429 or a challenge page), and prices that depend on your location, cart, variant or currency choice. For these the product shows "Couldn't read the price" or the site's error.
- Checks run only while Chrome is open. Chrome may delay alarms while the computer sleeps.
- The first price is the one shown in your browser; later checks see the page as a visitor without cookies, which can differ (for example member prices or a different currency). A change of currency is reported as "couldn't read" rather than recorded.
- A picked element can stop working when the shop changes its page layout; then the automatic order is tried, and if nothing is found the status says so.
- Chrome does not allow extensions on `chrome://` pages, other extensions, or the Chrome Web Store.

## Files and libraries
- `manifest.json`: extension manifest (Manifest V3).
- `background.js`: service worker for scheduled checks, notifications and saving products.
- `offscreen.html`, `offscreen.js`: parses downloaded product pages with DOMParser.
- `popup.html`, `popup.css`, `popup.js`: detection, tracking and the product list with sparkline charts (canvas, no library).
- `js/price.js`: price parsing and the shared extraction order (used in the page, the offscreen document and the popup).
- `content/detect.js`: read-only price detector injected into the current tab.
- `content/picker.js`: element picker for choosing the price yourself.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit and logo.
- `icons/`: Editgoo extension icons.
- Third-party libraries: none. The refresh and trash glyphs are inline SVGs from Lucide (ISC license, `lib/LICENSES/lucide-LICENSE.txt`).
