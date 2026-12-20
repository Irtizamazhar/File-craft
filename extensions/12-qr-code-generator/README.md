# QR Code Generator – Create QR for Any Page

QR code generator for the current page, text, links, Wi-Fi and contacts, with custom colours, logo and PNG or SVG download.

## Main features
- **Page:** a QR code for the tab you are on, ready as soon as you open the popup.
- **Text** and **URL** codes (a bare domain such as `example.com` gets `https://` added).
- **Wi-Fi:** network name, password, security (WPA/WPA2/WPA3, WEP or open) and hidden network. Phones that scan it can join the network. Special characters (`\ ; , : "`) are escaped correctly.
- **Contact:** a vCard 3.0 business card (name, phone, email, company, job title, website, address).
- **Right-click menu:** "QR code for this page", "QR code for this link" and "QR code for the selected text".
- **Style:** code and background colours (with a warning when the contrast is too low or the colours are inverted), margin, PNG size up to 2048 px and error correction level L/M/Q/H.
- **Logo:** add your logo in the middle (choose a file, paste or drop an image). Error correction is switched to H automatically and the logo size is limited to 10–30% of the code width.
- **Export:** download a sharp PNG, a vector SVG, or copy the PNG to the clipboard.
- **Open in a tab** for a larger workspace.

## How to use
1. Click the Editgoo QR Code icon. A QR code for the current page appears.
2. Pick another type (Text, URL, Wi-Fi, Contact) and fill in the fields. The code updates as you type.
3. Open "Colours, size and logo" to style it.
4. Click **PNG**, **SVG** or **Copy**. Scan it with your phone camera before you print it.
5. Or right-click a page, a link or selected text and choose the Editgoo QR code item.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Reads the address and title of the current tab, only when you open the popup or use the right-click menu. |
| `contextMenus` | Adds the "QR code for this page / link / selected text" items to the right-click menu. |
| `storage` | Saves your style settings (colours, size, margin, error correction, logo) on this device. The right-click choice is kept in memory only until the popup reads it. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read page content, does not see your browsing history and has no access to other sites.

## Privacy
QR codes are created on your device. Nothing you encode – text, links, Wi-Fi passwords or contact details – is stored or sent anywhere; only the style settings and your logo image are saved with `chrome.storage.local`. No network requests except the account check below, no analytics, no tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome does not share the address of some tabs (for example `chrome://` pages); use the URL tab there.
- A QR code holds about 2,900 bytes at most (fewer with higher error correction or a logo). Very long texts will not fit.
- Text is stored as UTF-8. Almost all modern phone cameras read it, but some very old scanner apps may show non-Latin characters wrongly.
- Logos, light colours and small margins make codes harder to read. Always test-scan before printing.
- If Chrome cannot open the popup from the right-click menu, the same tool opens in a small window instead.
- On some systems Chrome closes the popup while a file picker is open. If that happens when you choose a logo, use **Open in a tab** (top right) or paste the image with Ctrl+V.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: popup (also used in a tab or a small window).
- `background.js`: right-click menu.
- `js/payload.js`: Wi-Fi, vCard, URL and text payloads. `js/qr-render.js`: canvas and SVG drawing.
- `lib/qrcode/qrcode.js`, `lib/qrcode/qrcode_UTF8.js`: qrcode-generator 2.0.4 by Kazuhiko Arase, MIT license (`lib/LICENSES/qrcode-generator-LICENSE.txt`), unmodified.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
- "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
