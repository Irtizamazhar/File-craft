# Image to Text – OCR Text Extractor

Image to text OCR that reads text from any part of a web page or an image file, offline in 7 languages, ready to copy or save.

## Main features
- **Select text on a page:** drag a box over any part of the current tab (text in images, videos, canvases, scanned PDFs shown as images). The area is captured and read at once.
- **Open, drop or paste an image:** PNG, JPG, WebP, GIF, BMP or AVIF from a file, drag and drop, Ctrl+V or the Paste button.
- **Local OCR:** Tesseract.js runs in a web worker inside the extension, so no image or text is sent anywhere. There is no remote OCR API.
- **7 bundled languages:** English, Urdu, Arabic, Hindi, French, German and Spanish. You can choose several at once (for example English + Urdu). Right-to-left results are shown right to left.
- **Layout choice:** Automatic, one block of text, a single line, or scattered text.
- **Small text is enlarged** before reading, which helps a lot with screen text. You can turn this off.
- **Result:** editable text, word count and average confidence. **Copy** it or **Download .txt** (UTF-8).
- Your languages and options are remembered.

## How to use
1. Click the Editgoo OCR icon and choose **Select text on this page**. Drag a box over the text, or press Esc to cancel.
2. The OCR page opens next to your tab and reads the text. The first run takes a moment while the OCR engine and language data load.
3. To read an image file instead, choose **Open or paste an image** in the popup. Then click **Open file**, drop an image, or press Ctrl+V.
4. Tick the languages in the image and click **Extract text** to read it again with the new settings.
5. Correct the text if needed, then **Copy** it or **Download .txt**.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the extension capture the current tab, only after you click its icon. |
| `scripting` | Shows the drag-to-select box on the page when you choose "Select text on this page". |
| `storage` | Remembers your languages and options on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension cannot see any site until you click its icon. It reads only the area you select, as an image. It does not read page text, form data or browsing history. The extension pages use `'wasm-unsafe-eval'` in their content security policy only to run the bundled Tesseract WebAssembly engine. No remote code is loaded.

## Privacy
Images and text never leave your computer. No analytics. A selected area is passed to the OCR page through the browser's local database (IndexedDB) and deleted as soon as the OCR page has loaded it. If the page never opens, a later capture deletes it once it is more than 24 hours old. Images you open or paste stay in that tab's memory only.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- OCR is never perfect. Results are best for clear, horizontal printed text with good contrast. Handwriting, decorative fonts, very small or blurry text, text on busy backgrounds and rotated text often come out wrong. Check the result before you use it.
- In Arabic and Urdu, spaces between words can be lost (in our test "مرحبا بالعالم" came out as one word). Our automatic tests cover English and Arabic text, and English with English + Urdu selected. Hindi, French, German and Spanish recognition was not tested.
- Each extra language slows reading down and can lower accuracy, so pick only the languages in the image.
- Only the 7 bundled languages are available. Others cannot be downloaded (no network use).
- Chrome does not allow extensions to capture its own pages, other extensions or the Web Store. Take a screenshot of those and paste it instead. The selection captures only what is visible in the tab.
- Very large images (over about 32 megapixels) are refused. Crop them first.
- The Paste button needs clipboard permission. If Chrome blocks it, press Ctrl+V on the OCR page.
- PDF files cannot be opened directly. Take a screenshot of the PDF page and paste it with Ctrl+V.

## Files and libraries
- `background.js`: captures and crops the selected area and opens the OCR page.
- `content/area.js`: the drag-to-select overlay (shadow DOM, removed before the capture).
- `js/idb.js`: hands the captured image to the OCR page through IndexedDB.
- `js/langs.js`: the list of bundled languages.
- `pages/ocr.html`, `pages/ocr.css`, `pages/ocr.js`: the OCR page.
- `popup.html`, `popup.css`, `popup.js`: the popup.
- `lib/tesseract/tesseract.min.js` (63 KB) and `lib/tesseract/worker.min.js` (111 KB): tesseract.js 7.0.0, Apache-2.0 (`lib/LICENSES/tesseract.js-LICENSE.txt`). The third-party notices bundled in the minified files are kept in `*.LICENSE.txt` next to them.
- `lib/tesseract-core/tesseract-core-simd-lstm.wasm.js` (3.9 MB): tesseract.js-core 7.0.0 (Tesseract OCR compiled to WebAssembly), Apache-2.0 (`lib/LICENSES/tesseract.js-core-LICENSE.txt`). Only the SIMD + LSTM build is included, because every Chrome version this extension supports (120+) has WebAssembly SIMD.
- `lib/lang/*.traineddata.gz` (11.2 MB in total): eng 2.95 MB, spa 2.10 MB, ara 1.66 MB, hin 1.39 MB, deu 1.33 MB, urd 1.02 MB, fra 0.71 MB. These are the `4.0.0_best_int` files from @tesseract.js-data/&lt;lang&gt; 1.0.0, MIT (`lib/LICENSES/tesseract.js-data-LICENSE.txt`), based on the Tesseract project's tessdata_best models (Apache-2.0).
- All library files are copied unchanged.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
