# Editgoo extensions – build guide

Read this first, then your extensions' entries in `SPECS.md`. Paths below are relative to `D:\File-craft\extensions\`.

## 0. Website safety (non-negotiable)
`D:\File-craft` is the owner's LIVE Next.js website repository. You work **only** inside `D:\File-craft\extensions\`.
- Never create, edit, move or delete anything outside `extensions\`. Never touch `app/`, `components/`, `lib/`, `public/`, `scripts/` (the website's), `package.json`, `tsconfig.json`, `.eslintrc.json`, `.gitignore`, `next.config.mjs`, `.env*`.
- Never run `git` commands, `npm install/update/audit`, `npm run build/dev`, `next`, or anything in the repo root. You do not need npm at all: libraries are already installed in `_shared/tools/node_modules` – copy the files you need.
- Never kill processes you did not start. **Never** `taskkill /IM node.exe`, `Stop-Process -Name node`, `pkill node`, etc. (the owner's dev server is a node process on port 3000). Do not use ports 3000/3100/3101.
- Do not edit the shared files owned by the lead: `_shared/ui/*`, `_shared/js/*`, `_shared/tests/harness.mjs`, `_shared/tests/pages/*` (existing ones), `_shared/catalog.json`, `_shared/BUILD-GUIDE.md`, `_shared/SPECS.md`, `scripts/*`. You MAY add new test pages named `_shared/tests/pages/NN-*.html` and your test files `_shared/tests/NN-<folder>.test.mjs`.
- No `.ts/.tsx/.mts/.cts/.d.ts` files anywhere in `extensions\` (the website's tsconfig would type-check them). No `node_modules` inside extension folders.

## 1. Product rules
- Chrome Manifest V3, plain HTML/CSS/JS, no build step, no TypeScript, no frameworks. Each extension is fully self-contained in its folder (it gets zipped on its own).
- 100% local: no paid API, no server of ours, no analytics, no tracking, no remote code. Never load scripts/styles/fonts from a CDN. Libraries go into the extension's `lib/` with their LICENSE.
- Privacy: never collect or transmit user data; never store passwords or payment card data; never save sensitive form fields; never send browsing history, cookies or page content anywhere. Settings live in `chrome.storage.local` (or `.sync` for small settings).
- Minimum permissions. Prefer `activeTab` + `scripting` (granted when the user clicks the toolbar icon, a context-menu item or a keyboard command). For "always on" features use `optional_host_permissions` and ask at the moment the user turns the feature on (see §4). Put `"<all_urls>"` in required `host_permissions` only when the core feature cannot work otherwise, and explain why in the README.
- Never promise what MV3 cannot do. If a feature is restricted, build the safe alternative and say so in the README "Known limitations". Mark anything not done/untested honestly in your report.
- Chrome Web Store policy: single clear purpose, no misleading claims, no keyword stuffing, no other brands' trademarks in names (except the names given in the catalog), no downloading from YouTube, no remote code.

## 2. Folder layout (per extension)
```
NN-folder/
  manifest.json
  popup.html  popup.css  popup.js          toolbar popup (most extensions)
  background.js                            service worker (only if needed)
  content/*.js  content/*.css              scripts injected into pages (only if needed)
  pages/*.html  pages/*.js  pages/*.css    full-page tools, options page, block page, etc. (if needed)
  lib/...                                  third-party files + lib/LICENSES/<name>-LICENSE.txt
  ui/brand.css  ui/ui.js  ui/editgoo-logo.png   ALREADY COPIED – do not edit these copies
  icons/icon16.png icon32.png icon48.png icon128.png   ALREADY GENERATED – do not replace
  README.md                                store description + notes (format in §6)
```
Names must not start with `_` (Chrome reserves them). Keep files small and readable; comment the non-obvious parts.

## 3. manifest.json
Start from `_shared/template/manifest.json`.
- `name`: EXACTLY the `store` value in `_shared/catalog.json` (same dashes `–`, ampersands, capitals). `short_name`: the catalog `short` value (`Editgoo …`).
- `description`: one natural sentence ≤ 132 characters using the main keyword = first line of README.
- `version` `1.0.0`, `minimum_chrome_version` `"120"` (raise only if an API needs it), `author` `Editgoo`, `homepage_url` `https://www.editgoo.com/`.
- `icons` 16/32/48/128 and `action.default_icon` 16/32 → `icons/iconNN.png`. `action.default_title` = short name.
- Service worker: `"background": {"service_worker": "background.js"}` (add `"type": "module"` only if you use `import`).
- Pages using WebAssembly (Tesseract, Mediabunny, pdf.js wasm decoders) need `"content_security_policy": {"extension_pages": "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"}`. Nothing looser.
- Max 4 `commands` with `suggested_key`; prefer `Alt+Shift+<letter>`. Users can change them at `chrome://extensions/shortcuts`.

## 4. Patterns that work (use these)
**UI.** Copy the header markup from `_shared/template/popup.html`: logo `ui/editgoo-logo.png` (class `eg-logo`, never stretched or recoloured) + separator + tool name. Use classes from `ui/brand.css` (`eg-btn eg-btn-primary`, `eg-input`, `eg-switch`, `eg-tabs`, `eg-list`, `eg-card`, `eg-notice`, `eg-badge`…) and helpers from `ui/ui.js` (`EG.toast`, `EG.copy`, `EG.download`, `EG.activeTab`, `EG.canScript`, `EG.el`, `EG.toCsv`, `EG.tabs`…). Popup width is 370px (max height 600px; scroll inside). Full-page tools use `<body class="eg-page">` + `.eg-header` + `.eg-container`. Brand: coral `#f04457`, dark coral `#d52e43`, ink `#11182e`, muted `#586074`, line `#e8dfe5`. Clean, calm, consistent; good empty states and error messages; keyboard accessible; `aria-label` on icon buttons.
**No inline JS** in HTML (no `<script>…</script>`, no `onclick=`, no `javascript:` links) – MV3 CSP blocks them. No `eval`/`new Function`/string timers.
**Restricted pages.** Extensions cannot script `chrome://`, `edge://`, the Chrome Web Store, other extensions, `view-source:`; `file://` only if the user enabled "Allow access to file URLs". Check `EG.canScript(tab.url)` and show a friendly message.
**activeTab flow (one-off on the current tab):** popup → `const tab = await EG.activeTab()` → `chrome.scripting.executeScript({target:{tabId: tab.id}, files:['content/x.js']})` or `func:` → results come back in `[{result}]`. `chrome.scripting.insertCSS/removeCSS` for styles. Guard content scripts against double injection (`if (window.__egX) …`).
**Optional host access ("always on for this site / all sites"):** manifest `"optional_host_permissions": ["<all_urls>"]` + `_shared/js/site-access.js` (copy it into your extension as `js/site-access.js`). In a click handler, compute the URL first, then make `chrome.permissions.request(...)` (`SiteAccess.request(url)` / `requestAll()`) the FIRST await – Chrome requires the user gesture. The popup may close while Chrome shows the prompt, so the background must do the follow-up: `importScripts('js/site-access.js'); SiteAccess.keepInSync([{ id:'main', js:['content/x.js'], css:[...], runAt:'document_start' }])` registers content scripts for every granted host and removes them when access is revoked. Show the current state in the popup ("Always on for example.com ✓ / Turn off").
**Service worker lifetime.** MV3 workers stop after ~30 s idle: keep state in `chrome.storage` (`storage.session` for temporary state), register all listeners at the top level synchronously, use `chrome.alarms` (minimum 30 s) instead of `setInterval` for anything periodic.
**No DOM in the worker.** Use an offscreen document (`chrome.offscreen.createDocument({url:'offscreen.html', reasons:['DOM_PARSER'|'AUDIO_PLAYBACK'|'USER_MEDIA'|'CLIPBOARD'|'BLOBS'], justification:'…'})`, permission `offscreen`) for DOMParser, audio, canvas or clipboard work started from the background.
**Fetching other sites** from extension pages/worker needs host permission for that site (optional permission per origin, requested when the user adds it). Use `credentials: 'omit'` unless the feature truly needs the user's login, a timeout (`AbortSignal.timeout(10000)`), and read only what you need.
**Downloads.** `EG.download(name, blobOrText)` in an extension page needs no permission. Use the `downloads` permission only when the feature is about downloads.
**Clipboard.** `EG.copy(text)` in popups/pages. Images: `navigator.clipboard.write([new ClipboardItem({'image/png': blob})])` in a focused extension page.
**Context menus.** Create them in `chrome.runtime.onInstalled` (`contextMenus` permission); a menu click grants activeTab for that tab. Export the click handler on `self` (e.g. `self.handleMenuClick = handleMenuClick`) so tests can call it.
**declarativeNetRequest.** Static rulesets in `rules/*.json` (`declarative_net_request.rule_resources`); dynamic rules via `updateDynamicRules`. `block`/`allow`/`allowAllRequests` need no host permission; `redirect`/`modifyHeaders` need host permission for the request URL (`declarativeNetRequestWithHostAccess` + optional host permissions). Badge counts: `setExtensionActionOptions({displayActionCountAsBadgeText:true})`. `getMatchedRules({tabId})` works with activeTab (popup open) without the feedback permission.
**Large data between pages.** Do not push big data URLs through `chrome.storage.session` (10 MB limit). Use IndexedDB (shared by all pages and the worker of the extension) or messaging.

## 5. Libraries (already installed – copy only the files you need, never the whole package)
| Library | Licence | Files to copy (from `_shared/tools/node_modules/…`) | Notes |
|---|---|---|---|
| pdf-lib 1.17.1 | MIT | `pdf-lib/dist/pdf-lib.min.js` (global `PDFLib`) | + `pdf-lib/LICENSE.md` |
| pdf.js (pdfjs-dist 6.5) | Apache-2.0 | `pdfjs-dist/build/pdf.min.mjs`, `pdf.worker.min.mjs` (+ `wasm/` only if needed) | ES module: `<script type="module">`, `GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.mjs'`, `isEvalSupported:false`. + `pdfjs-dist/LICENSE` |
| qrcode-generator 2.0 | MIT | `qrcode-generator/dist/qrcode.js` (global `qrcode`; `qrcode_UTF8.js` adds UTF-8) | the package has no LICENSE file: write the MIT text with "Copyright (c) 2009 Kazuhiko Arase" (from the source header) to `lib/LICENSES/qrcode-generator-LICENSE.txt` |
| @mozilla/readability 0.6 | Apache-2.0 | `@mozilla/readability/Readability.js` | content script; sanitise output (strip `on*` attributes, `javascript:` URLs) |
| tesseract.js 7 + core 7 | Apache-2.0 | `tesseract.js/dist/worker.min.js`, `tesseract.js/dist/tesseract.min.js`, core `tesseract-core-*lstm.wasm.js` variants | `workerBlobURL:false`, local `workerPath`/`corePath`/`langPath`, `gzip:true`, `cacheMethod:'none'`; wasm CSP |
| @tesseract.js-data/{eng,urd,ara,hin,fra,deu,spa} | MIT | `<lang>/4.0.0_best_int/<lang>.traineddata.gz` | |
| mediabunny 1.66 | MPL-2.0 | `mediabunny/dist/bundles/mediabunny.min.mjs` (ES module; docs in the package README / `dist/mediabunny.d.ts`) | replaces ffmpeg.wasm (its core is GPL-2.0-or-later, not commercial-safe for this project). Keep the file unmodified + licence |
| fflate 0.8 | MIT | `fflate/umd/index.js` (global `fflate`) | ZIP for batch downloads |
| diff (jsdiff) 9 | BSD-3-Clause | `diff/dist/diff.min.js` (global `Diff`) – check the path | text diffs |
Put each licence text into `lib/LICENSES/`. List every library (name, version, licence, files) in the README "Files and libraries" section. Do not add any other third-party code without a licence check (MIT/BSD/Apache/ISC/MPL only; no GPL/AGPL/non-commercial). Only Editgoo icons from `icons/`; Lucide glyph SVGs (ISC) may be inlined for UI icons.

## 6. README.md format (validator enforces the headings)
```
# <Store name exactly>

<One natural sentence describing the extension with its main keyword = manifest description.>

## Main features
## How to use
## Permissions          (table: permission → why; say clearly what is NOT accessed)
## Privacy
## Known limitations
## Files and libraries
```
Plain, honest language. No keyword stuffing, no "best/#1", no claims you did not implement and test.

## 7. Testing (required) – real browser, real clicks
1. `node scripts/validate.mjs NN` must say OK (fix every ERROR; read every WARN).
2. Write `_shared/tests/NN-<folder>.test.mjs` with `node:test` + `_shared/tests/harness.mjs` and run `node --test _shared/tests/NN-<folder>.test.mjs`. The harness loads the extension in headless Chrome 158 via puppeteer-core and serves `_shared/tests/pages/` (see the header of harness.mjs for routes: `/article.html`, `/form.html`, `/shop.html`, `/media.html`, `/product?id=1` with `h.server.set('price:1','39.99')`, `/value?key=k`, `/status/404`, `/redirect?to=…`, `/img/800x600.png`, `/tone.wav`; second origin via `h.url(path,'localhost')`).
   ```js
   import { test } from 'node:test';
   import assert from 'node:assert/strict';
   import { withExtension, sleep } from './harness.mjs';
   test('extracts links from the current page', async () => {
     await withExtension('11-link-extractor', async (h) => {
       const page = await h.newPage(h.url('/article.html'));
       const popup = await h.openPopup(page);          // real toolbar click → activeTab for that page
       await popup.click('#extract');
       await popup.waitForSelector('.link-row');
       assert.ok((await popup.$$('.link-row')).length > 5);
       await h.screenshot(popup, 'popup');             // then LOOK at the PNG (Read tool) to check the UI
       h.assertNoErrors();                             // uncaught errors / console.error anywhere in the extension
     });
   });
   ```
   - `{ grantOptional: true }` = the user accepted your optional permissions; `extraHostPermissions: ['http://127.0.0.1/*']` lets tests inject content scripts that normally match other sites (e.g. a mock YouTube page); `manifest: (m) => {…}` patches the test copy only.
   - `h.sw()` → the service worker (`await (await h.sw()).evaluate(() => …)` to call your exported handlers, fire alarm handlers, read storage). `h.storage()`, `h.extEval(fn)`, `h.openPage('pages/options.html')`, `h.backgroundPage(url)`, `h.waitForDownload(/\.csv$/)`, `h.activeTabId()`.
   - Activating another tab (`h.newPage`, `bringToFront`) closes the popup, exactly like Chrome. Use `h.backgroundPage()` if the popup must stay open.
   - Things CDP cannot click (context menus, keyboard commands, permission prompts, the native EyeDropper, notifications) → call the handler through `h.sw()` and say "handler tested, UI path not automatable" in your report.
   - At most 2 browsers run at once machine-wide (the harness waits for a slot) – keep tests focused (aim < 60 s per extension). The machine has little free RAM.
3. Look at your popup/page screenshots (Read the PNG) – the UI must look clean and branded.
4. Report only what you actually ran. "Implemented, not automatically testable" is fine when true.

## 8. Your final report (to the lead) – per extension
`NN | status Complete/Partial/Skipped | features done | features partial or not done + why | permissions | libraries + licences | tests: what ran and passed (counts), what is untested`. Also list any file you created outside your folders (should only be your test files/pages).
