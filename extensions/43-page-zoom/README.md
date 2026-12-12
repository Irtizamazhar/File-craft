# Page Zoom & Image Hover Zoom

Page Zoom remembers a zoom level for each site, adds zoom shortcuts and a default zoom, and enlarges images when you hover them.

## Main features
- Zoom the current page with −/+ buttons or presets from 50% to 300%; the current zoom is always shown.
- Per-site zoom: the zoom you choose is saved for the site and applied every time you open it (also when you zoom with Ctrl + / − or Ctrl + mouse wheel, if "Remember zoom changes" is on).
- Default zoom for all other sites (for example 110%).
- Reset: back to the default zoom and forget the site's zoom.
- Keyboard shortcuts: `Alt+Shift+Up` zoom in, `Alt+Shift+Down` zoom out, `Alt+Shift+0` reset (change them at `chrome://extensions/shortcuts`).
- Sites list: every site with its own zoom, with "forget" buttons.
- Image hover zoom: hover an image, or a link to an image, to see a large preview next to the cursor (the linked full-size image, the largest `srcset` image, or the image at its natural size). Small icons are skipped. Options: only while holding Shift/Alt/Ctrl, delay, minimum image size.
- Image zoom can be used once on the current tab, or turned on for one site or all sites.

## How to use
1. Click the Editgoo Page Zoom icon. Use **−**, **+** or a preset; the zoom is remembered for the site.
2. Pick a **Default zoom for other sites** if you want every site larger or smaller.
3. Open **Image zoom** and click **Use on this tab**, **Always on this site** or **On all sites**, then hover images.

## Permissions
| Permission | Why it is needed |
|---|---|
| `tabs` | Reads the address of your tabs to know which site's zoom to apply. Addresses never leave your device. |
| `storage` | Saves your site zooms and settings on this device. |
| `activeTab`, `scripting` | Runs the image hover zoom on the current tab when you click "Use on this tab". |
| Optional: access to a site or all sites | Only asked for when you turn on "Always on this site" or "On all sites", so the image hover zoom starts by itself on those pages. You can turn it off at any time. |

The extension does not collect page content, cookies or browsing history. The hover zoom only reads image addresses on the page to show the preview, and nothing is sent anywhere.

## Privacy
Everything runs on your device. The extension does not collect, send or sell any data, and it has no analytics or tracking. Site zooms and settings are stored locally with `chrome.storage.local`. Image previews load the image from the page's own site, just as the page itself does.

## Known limitations
- Chrome keeps zoom per host name, so `www.example.com` and `example.com` are separate sites.
- With the default zoom at 100% and "Remember zoom changes" on, zoom levels you set in Chrome before installing are kept. With any other default, sites without their own zoom in the extension's list use that default.
- Chrome does not allow extensions on `chrome://` pages, the Chrome Web Store or other extensions: zoom can still be changed there, but image zoom cannot run.
- Image zoom works on normal `<img>` images and links to image files; images drawn with CSS backgrounds or canvas are not previewed. Turning image zoom off takes effect on open pages after they reload.
- Keyboard shortcuts only work if no other extension or program uses the same keys.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `background.js`: service worker that applies and remembers zoom, handles shortcuts and registers the image zoom script for allowed sites.
- `js/zoom-core.js`: zoom steps, settings and the per-site list. `js/site-access.js`: Editgoo helper for optional site access.
- `content/hoverzoom.js`: image hover zoom (runs in the page, preview inside a shadow root).
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none.
