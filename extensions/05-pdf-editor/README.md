# PDF Editor – Edit, Sign & Merge PDF Files

PDF editor that adds text, highlights, drawings and signatures, rotates, deletes and reorders pages and merges PDF files.

## Main features
- Open a PDF from your computer (button or drag and drop), or click **Open this tab's PDF** in the popup when the current tab shows a PDF from the web.
- Pages are shown with pdf.js; zoom in and out.
- **Text**: click on a page and type (several lines are fine). Choose the size and colour; double-click text later to change it. Text that is placed on a turned page is written turned the same way, so it reads upright.
- **Highlight**: drag over an area. The colour is laid over the page with a "multiply" blend, so the words underneath stay readable.
- **Draw**: freehand pen in four colours and four line widths.
- **Sign**: draw your signature with the mouse, pen or finger, or type your name in a handwriting-style font, then click on a page to place it. Drag the signature to move it and drag its corner square to resize it.
- **Select**: click an item to select it, drag to move it, press Delete to remove it, change its colour, size or line width from the toolbar.
- **Pages** sidebar: rotate left or right, delete, move up or down, or drag a thumbnail to a new position.
- **Add PDF (merge)**: adds all pages of other PDFs at the end (several files at once are fine). Drop a PDF on an open document to add it the same way.
- **Undo** (Ctrl+Z) for every change, including page changes and merging.
- **Save PDF** (Ctrl+S) downloads a new file called `name-edited.pdf`. The original file is not changed.
- Keyboard: V select, T text, H highlight, D draw, S sign, Esc back to Select.

## How to use
1. Click the Editgoo PDF Editor icon in the toolbar and choose **Open PDF editor** (or **Open this tab's PDF** while a PDF is open in the tab).
2. Click **Choose PDF** or drop a PDF on the page.
3. Pick a tool (Text, Highlight, Draw, Sign) and click or drag on a page.
4. Use the page sidebar to rotate, delete or reorder pages, and **Add PDF (merge)** to add more pages.
5. Click **Save PDF**. Chrome saves `name-edited.pdf` to your downloads.

## Permissions
- `activeTab`: lets **Open this tab's PDF** read the PDF in the current tab, only after you click the extension and only for that tab.
- `scripting`: runs a small function in that tab that downloads the same PDF again from the same address (with your normal login cookies for that site) and passes it to the editor.
- Extension page security policy allows `'wasm-unsafe-eval'`: pdf.js uses WebAssembly decoders (JPEG 2000, JBIG2 images and colour profiles) that ship with the extension. No remote code is loaded.
- Host access to `https://www.editgoo.com/*`: asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website.
- `storage`: remembers the result of the account check on this device.

## Privacy
Everything happens in your browser. PDFs are opened, edited and saved on your computer; nothing is uploaded, there are no analytics and no network request other than the account check below and re-reading the PDF of the current tab when you ask for it. The PDF passed from a tab is kept in the extension's own browser storage only until the editor opens it, then deleted.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- This editor adds new content on top of the page. It cannot change or delete text, images or drawings that are already in the PDF.
- Added text uses the built-in Helvetica font, which only has Western European letters (Windows-1252). Other scripts (for example Arabic, Urdu, Hindi, Chinese, Cyrillic or emoji) are written as "?"; the editor warns you while you type.
- Encrypted PDFs (password-protected, or locked against changes) cannot be edited; the editor says so and does not open them.
- The saved file is a new PDF built from the pages you kept. Bookmarks/outline, document attachments and fillable form fields do not carry over as working features (form fields keep their look but are no longer fillable), and links that jump to other pages may stop working. Deleted pages are not in the saved file at all.
- Page thumbnails show the original page content, not the items you added.
- **Open this tab's PDF** works for PDFs opened from web addresses ending in `.pdf`. PDFs opened from your computer (`file://`), PDFs that need a login session Chrome won't send again, very large files (over 60 MB) or pages Chrome protects must be downloaded and opened with **Choose PDF** instead; the popup explains this when it happens.
- Very large or complex PDFs need a lot of memory; files over 250 MB are refused.
- The typed signature uses handwriting-style fonts installed on your computer (such as Segoe Script); without them it falls back to another cursive font. A signature made here is an image of your signature, not a certified digital signature.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup (open the editor or hand over the tab's PDF).
- `pages/editor.html`, `pages/editor.css`, `pages/editor.js`: the editor.
- `js/pdf-save.js`: writes the edited PDF with pdf-lib; `js/handoff.js`: passes a PDF from the popup to the editor through the extension's IndexedDB.
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party:
  - pdf.js (`pdfjs-dist`) 6.5.438, Apache-2.0: `lib/pdfjs/pdf.min.mjs` (464 KB), `lib/pdfjs/pdf.worker.min.mjs` (1.2 MB). Licence: `lib/LICENSES/pdfjs-LICENSE.txt`.
  - pdf.js image decoders (in `lib/pdfjs/wasm/`, 0.9 MB, licences next to the files): OpenJPEG (BSD-2-Clause), JBIG2 decoder from PDFium (BSD-3-Clause), qcms colour management (MIT).
  - Adobe CMaps for Asian-language PDFs (`lib/pdfjs/cmaps/`, 1.4 MB, BSD-3-Clause, `cmaps/LICENSE`) and a CMYK colour profile (`lib/pdfjs/iccs/`, 20 KB, CC0).
  - pdf-lib 1.17.1, MIT: `lib/pdf-lib.min.js` (516 KB), which bundles @pdf-lib/standard-fonts (MIT), @pdf-lib/upng (MIT), pako (MIT and Zlib) and tslib (0BSD). Licences in `lib/LICENSES/`.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license).
- Tests: `_shared/tests/05-pdf-editor.test.mjs` builds test PDFs with pdf-lib, edits them in the real editor in Chrome, and checks the saved file with pdf-lib and pdf.js (page order, rotation, text and its position, the signature image and the highlight blend), plus encrypted/non-PDF files and the popup hand-off.
