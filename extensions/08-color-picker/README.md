# Color Picker – Eyedropper & Color Palette

Color picker with an eyedropper for any web page, HEX, RGB and HSL codes, colour history and page palette extraction.

## Main features
- **Eyedropper:** pick any pixel on a web page with Chrome's built-in EyeDropper. The HEX code is copied to the clipboard and saved to your history.
- **HEX, RGB and HSL** for every colour; click a code to copy it.
- **Converter:** type `#F04457`, `rgb(240, 68, 87)` or `hsl(353, 85%, 60%)` (or use the colour chooser) to see the other formats. Press Enter to save it to the history.
- **History:** your last 30 colours as swatches. Click to view, delete single colours or clear all.
- **Page palette:** the 12 main colours of the current page (backgrounds, text, borders and SVG fills), with near-identical shades grouped together and their share of the page.
- **Export the palette** as CSS variables or JSON (copy or save as a file).

## How to use
1. Open a web page and click the Editgoo Color Picker icon.
2. Click **Pick a colour from the page**. The popup closes and a small Editgoo bar appears at the top of the page.
3. Click **Click here to pick a colour** on that bar, then click anywhere on the page. Press Esc to cancel.
4. The bar shows HEX, RGB and HSL (click to copy) and **Pick another**. Close it with × or Esc.
5. Open the popup again to see the colour in your history, or use **Page palette** → **Extract colours from this page**.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the extension work on the current tab only after you click its icon. |
| `scripting` | Shows the eyedropper bar on the page and reads the page's computed colours for the palette, only when you ask. |
| `storage` | Saves your colour history (up to 30 colours) on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension has no access to any site until you click its icon, and it does not read text, form data or browsing history.

## Privacy
Everything runs on your device. Colours are stored with `chrome.storage.local`; nothing is sent anywhere. No network requests except the account check below, no analytics, no tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome's eyedropper must be started by a click on the page itself, so the popup closes and the page bar asks for that click. Picking directly from the popup is not offered because the popup closes as soon as you click the page.
- Chrome does not allow extensions on `chrome://` pages, other extensions, the Chrome Web Store or (unless allowed in the extension settings) local files.
- The page palette reads CSS colours only. Colours inside images, videos, canvases and cross-origin frames are not included (use the eyedropper for those).
- Very large pages are sampled up to 8,000 elements.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup (history, converter, page palette).
- `content/picker.js`: the in-page eyedropper bar (injected only when you click Pick).
- `js/color.js`: colour parsing, HEX/RGB/HSL conversion, palette grouping and export.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit.
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
