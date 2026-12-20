# Unit Price Calculator – Compare Prices per Unit

Unit price calculator that compares products by price per kg, litre or item, with prices read from shop pages or typed in.

## Main features
- Price per kg and per 100 g, per litre and per 100 ml, or per item, for every product you add.
- "Add from this page" reads the product on the current shop page: price from JSON-LD Product offers, microdata `itemprop="price"`, `product:price:amount` / `og:price:amount` meta tags, or the visible price text (crossed-out "old" prices are skipped); the name from the main heading or `og:title`; the size from the product name.
- On a page that lists several products (one price and one title per card), it shows them all so you can tick the ones to add.
- Understands sizes such as `5 kg`, `500 g`, `1.5 L`, `1,5 l`, `330 ml`, `75 cl`, `6 x 330 ml`, `330ml x 6`, `12 pack`, `pack of 6`, `2 lb`, `16 oz`, `16 fl oz`, `dozen`, and prices such as `Rs 2,450`, `$4.99`, `€6,49`, `£3.20`, `1.234,56`, `1 234,56 €`.
- Manual input for anything the page does not show: product, price, currency and size, with a live preview of the unit price.
- The table groups products by kind (weight, volume, count) and currency, highlights the best value in each group and shows how much more the others cost (+%).
- Sort by best value, lowest price, name or newest; edit or remove a product; clear the table.
- The table is kept on this device between visits.

## How to use
1. Open a product page or a shop list page and click the Editgoo Unit Price icon.
2. Click "Add from this page". Check the name, price and size in the form (or tick products in the list) and add them.
3. Use "Add manually" for products from a shelf label, a flyer or another shop.
4. Compare the price per kg, litre or item. The green row is the best value in its group.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the extension read the shop page you are on, only when you click "Add from this page" after opening the popup. |
| `scripting` | Runs the read-only script that finds the product name, price and size on that page. |
| `storage` | Keeps your comparison table on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read other tabs, your browsing history, cookies, accounts or payment details, and it does not run on any site by itself.

## Privacy
Everything runs on your device. The products you add (name, price, size and the page address) are stored only in `chrome.storage.local` and are never sent anywhere. No analytics, no tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Shop pages are built in many different ways. When a price or size cannot be found, or the wrong one is picked, correct it in the form before adding.
- The size must be in the product name or typed by you; sizes shown only in a picture or a separate table are not read.
- Products are only compared with others in the same currency and kind of unit (weight, volume or count). There is no currency conversion.
- `oz` is treated as weight and `fl oz` as volume (US fluid ounce); `gal` is the US gallon. Prices written with three decimals (for example `1.250` dinars) are read as thousands.
- Prices that a page loads later (for example after choosing a variant) are read as they are when you click the button.
- Chrome does not allow extensions on `chrome://` pages, other extensions, or the Chrome Web Store.

## Files and libraries
- `manifest.json`: extension manifest (Manifest V3).
- `popup.html`, `popup.css`, `popup.js`: the toolbar popup and comparison table.
- `js/units.js`: price and size parsing and unit price maths (no DOM, unit tested; also injected into the page for reading).
- `content/extract-product.js`: read-only script that finds the product name, price and size on the current page.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit and logo.
- `icons/`: Editgoo extension icons.
- Third-party libraries: none. Interface glyphs (scan, plus, pencil, trash) are inline SVGs from Lucide (ISC license, `lib/LICENSES/lucide-LICENSE.txt`).
