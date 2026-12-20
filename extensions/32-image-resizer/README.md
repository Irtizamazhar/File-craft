# Image Resizer & Compressor – JPG, PNG, WebP

Image resizer and compressor that converts JPG, PNG and WebP on your device, with batch processing and right-click support.

## Main features
- **Resize** by width and/or height (aspect ratio kept, or stretch / crop to fill / fit inside with a background), by percent, or keep the original size. Option to never enlarge smaller images.
- **Compress** JPG and WebP with a quality slider.
- **Maximum file size** (KB): the best quality that fits is found automatically; if even low quality is too big (or for PNG), the image is made smaller step by step until it fits.
- **Convert** between JPG, PNG and WebP (GIF, BMP, AVIF and SVG can be opened too). Transparent areas get a background colour of your choice when saving as JPG.
- **Batch:** add many images at once (choose, drag and drop, or paste) and process them in one go.
- **Before/after sizes** and the saving for every image and in total.
- **Download** each image, or all of them as one ZIP file.
- **Right-click** any image on a web page → "Resize or compress this image".
- **Metadata removed:** camera details and GPS location are not copied into the new files (the photo's rotation is applied first).

## How to use
1. Click the Editgoo Image Resizer icon. The resizer opens in a tab.
2. Drop images on the page, click **Choose images**, or paste an image (Ctrl+V).
3. Pick the size, format, quality and (optional) maximum file size on the left.
4. Click **Resize & compress**, then **Download** for each image or **Download all as ZIP**.
5. On any web page you can also right-click an image and choose **Resize or compress this image**.

## Permissions
| Permission | Why it is needed |
|---|---|
| `contextMenus` | Adds "Resize or compress this image" to the right-click menu of images. |
| `storage` | Saves your settings on this device. The address of a right-clicked image is kept in memory only until the resizer opens it. |
| Optional: access to a website (`optional_host_permissions`) | Only asked for when you right-click an image on a site that does not allow other pages to download its images. You grant it per site; you can remove it at any time in Chrome's extension settings. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read web pages, your browsing history or cookies. It has no access to any site unless you allow it for a right-clicked image.

## Privacy
All processing happens on your device with the browser's canvas. Images are never uploaded, stored or shared; they stay in the tab's memory until you close it. Only your settings are saved (`chrome.storage.local`). No analytics, no tracking. Right-clicked images are downloaded from their own site without your cookies.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Animated GIF and WebP files are saved as a single still image (the first frame).
- Images made by the page itself (`blob:` addresses) and images that need you to be signed in cannot be opened from the right-click menu; save them first and drop them in.
- PNG is lossless: a maximum file size for PNG can only be reached by making the image smaller.
- The longest side is limited to 16,384 pixels (a browser canvas limit).
- Colour profiles are converted to standard sRGB by the browser.

## Files and libraries
- `background.js`: opens the resizer page and adds the right-click menu.
- `pages/resizer.html`, `pages/resizer.css`, `pages/resizer.js`: the resizer page.
- `js/image-tools.js`: size planning, decoding, high-quality downscaling, encoding and the file-size search.
- `lib/fflate/fflate.js`: fflate 0.8.4 (UMD build, unmodified) by Arjun Barrett, MIT license (`lib/LICENSES/fflate-LICENSE.txt`), used to create ZIP files.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
