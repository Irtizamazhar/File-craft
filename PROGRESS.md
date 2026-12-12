# New tools expansion — progress (started 2026-11-30)

Adding 40 new tools to Editgoo without changing existing tools. Resume from this file if a session breaks.

## Plan
- **Pattern:** copies the structure of the 20 tools added on 2026-11-28 (`components/everyday-tools/ToolPage.tsx`): compact header + H1, the tool, a guide with how-to steps, FAQs, related tools, and WebApplication / BreadcrumbList / FAQPage JSON-LD.
- **Foundation (done):**
  - `lib/new-tools/registry.ts` — central registry of the 40 tools (slug/URL, name, short description, category, keywords, batch). Light, because the client-side directory imports it.
  - `lib/new-tools/content/<slug>.ts` + `index.ts` — per-tool title, meta description, H1, intro, how-to steps, sections, FAQs, related tools (server-only).
  - `components/new-tools/NewToolPage.tsx` — shared layout + `newToolMetadata(slug)` (canonical URL, Open Graph via the existing `pageMetadata`).
  - Styling reuses `components/everyday-tools/tools.module.css` (read-only); tool-specific CSS modules live next to each tool.
  - `tests/new-tools.test.mjs` — registry/page/SEO/wiring checks (fails while any page or content is missing or a placeholder).
- **Libraries:** pre-approved list, but existing equivalents are reused: gifenc (instead of gif.js), ExcelJS (instead of SheetJS), pdf-lib (instead of jsPDF), own JSZip-based EPUB parser (instead of epub.js), own expression parser (instead of mathjs). Heavy libraries load with dynamic `import()` only on their tool page.
- **Risky parts:** RAR (libarchive.js WASM worker), camera access (QR scanner needs a per-route Permissions-Policy), AI/paid APIs (need keys), crawler SSRF protection, in-browser inpainting model size (28 MB).

## Backup and baseline (2026-11-30, before any change)
- Source backup (no node_modules/build/cache/models/engines): `D:\File-craft-backup-2026-11-30\source.tar`; also `HEAD.txt` (299f466), `git-status.txt`, `file-list.txt` (382 files), `package.json`.
- Baseline: `npm run typecheck` pass, `npm run lint` pass, `npm test` 97/97 pass (logs in the backup folder). Browser-spec baseline from 2026-11-28: 366 passed / 14 skipped / 0 failed.

## Shared files changed (smallest additive change each)
| File | Change |
|---|---|
| `lib/directory.ts` | import `newTools`; append them to `directoryTools` (after all existing tools). |
| `app/sitemap.ts` | import `newTools`; append one sitemap entry per tool (lastModified 2026-11-30). |
| `lib/analytics.ts` | import `newToolSlugs` (`lib/new-tools/slugs.ts`, 40 slugs only, so every page does not ship the registry text); add their paths to the tool path map (page views and tool events). |
| `components/AllToolsDirectory.tsx` | import `newToolIcons`; new tools get their own icon, all other tools render exactly as before. |
| `next.config.mjs` | extra header rule: `/qr-code-scanner` only gets `camera=(self)`; every other page keeps `camera=()`. |
| `package.json` | 7 dependencies + 2 type packages (exact versions); build/postinstall also run `copy-new-tool-engines.mjs` and `setup-inpaint-model.mjs`; new `setup:inpaint-model` script. |
| `.gitignore` | ignore `public/models/migan_pipeline_v2.onnx` (downloaded by script). |
| `components/Faq.tsx` | "Which tools are available?" answer no longer says barcode tools are planned; lists the new tool groups. |
| `lib/site-pages.ts` | About › "What comes next": removed "barcode" from the planned categories (the Barcode Generator now exists). |
| `tests/browser/*.spec.ts` (existing) | directory counts updated for the 40 new tools: All 73→113, Images 20→30, Utilities 9→35, "qr code" search 1→2 (generator stays first). No other assertion changed. |

New support scripts: `scripts/copy-new-tool-engines.mjs` (libarchive worker + wasm → `public/engines/libarchive`), `scripts/setup-inpaint-model.mjs` (MI-GAN download, non-fatal). Pre-change SEO baseline build for comparison: `D:\File-craft-backup-2026-11-30\baseline-src` (backup extracted, node_modules junction, built with production SEO env).

## Session log
- 2026-11-30 ~14:10: foundation done (registry, content stubs, NewToolPage, wiring, engines, model, tests/new-tools.test.mjs); 10 subagents started.
- 2026-11-30 ~16:00 and ~21:00: subagents stopped twice on API usage limits; resumed from their transcripts each time.
- 2026-11-30 ~23:30: all 40 tools done; final verification below.

New dependencies: `jsbarcode@3.12.3` (MIT), `chart.js@4.6.1` (MIT), `@xyflow/react@12.12.1` (MIT), `three@0.187.0` (MIT), `imagetracerjs@1.2.6` (Unlicense), `libarchive.js@2.0.2` (MIT; libarchive BSD-2), `luxon@3.7.2` (MIT); dev: `@types/three@0.187.0`, `@types/luxon@3.7.6`. Model: MI-GAN `migan_pipeline_v2.onnx` (MIT, Picsart AI Research), pinned revision + SHA-256. `npm audit` findings are all pre-existing (eslint tooling, exceljs/uuid, image-size).

## Status
Status values: not started / in progress / done / partial / blocked.

| # | Tool | URL | Batch | Status | Notes |
|---|---|---|---|---|---|
| 1 | Online Timer | /online-timer | 1 | done | End-time based (single timeout + 200 ms display), Web Audio alarm (repeats ≤5 min), optional Notification, tab title, Space shortcut. Logic unit-tested; browser spec passed. |
| 2 | Online Stopwatch | /online-stopwatch | 1 | done | performance.now, laps with fastest/slowest, Space/L/R, copy + CSV. Logic unit-tested; browser spec passed. |
| 3 | Scientific Calculator | /scientific-calculator | 1 | done | Own tokenizer + recursive-descent parser (no eval), DEG/RAD, Ans, memory, history in localStorage. 6 unit-test groups; browser spec passed. |
| 4 | Unit Converter | /unit-converter | 1 | done | 11 categories incl. fuel economy, exact factors, formula line, all-units table. Factors/round-trips unit-tested; browser spec passed. |
| 5 | Binary to Text Converter | /binary-to-text | 1 | done | UTF-8 both ways (fatal decoder), spaced/comma/continuous input, positioned errors, hex/decimal byte table, copy + .txt. Unit tests pass; browser spec passed. |
| 6 | Morse Code Translator | /morse-code-translator | 1 | done | ITU table + prosign chart, auto-detect, unknown chars reported, Web Audio playback (PARIS timing, Farnsworth, tone), light synced (steady with reduced motion), offline WAV export. Unit tests pass; browser spec passed; sound not heard by a person. |
| 7 | Base64 Encoder & Decoder | /base64-encoder-decoder | 1 | done | Text (UTF-8, URL-safe, padding, 76-col wrap) and File mode (≤10 MB → Base64/data URI; Base64/data URI → file with magic-byte detection; only signature-verified raster images previewed, HTML/SVG never rendered). Unit tests pass; browser spec passed. |
| 8 | GPA & CGPA Calculator | /gpa-calculator | 1 | done | 5 presets (US 4.0 ±, 4.0 A–F, Pakistan HEC-style, 5.0, India 10-point) + editable custom scale, multiple semesters, previous CGPA, per-row validation, localStorage draft, copy summary. Unit tests pass; browser spec passed. |
| 9 | Grade Calculator | /grade-calculator | 1 | done | Weighted grade (% or points, normalised to graded weight, ≠100% warning), editable letter scale, final-exam needed (possible/impossible/secured), marks → %. Unit tests pass; browser spec passed. |
| 10 | Mouse Tester | /mouse-tester | 1 | done | 5 buttons (mouse events), wheel + tilt (non-passive listener), <80 ms repeat-press flag, 5 s CPS test, report-rate estimate (pointerrawupdate / coalesced events), trail, log. Context menu/autoscroll blocked inside the pad only. Unit tests + browser spec pass. |
| 11 | Dead Pixel & Monitor Test | /dead-pixel-test | 1 | done | 13 canvas screens at device-pixel size; fullscreen on the page root with fixed-overlay fallback (iPhone); keys/click/tap/right-click; fading hint; auto-advance; exerciser off by default behind photosensitivity confirmation, auto-stop. |
| 12 | Add Text to Image | /add-text-to-image | 2 | done | Canvas layers (font, outline, shadow, box, spacing, rotation), drag/touch + arrow keys, PNG/JPG/WebP at original size. Shared code: components/new-tools/canvas-design, lib/new-tools/canvas-design. Unit tests pass; browser spec passed. |
| 13 | YouTube Thumbnail Maker | /youtube-thumbnail-maker | 2 | done | 1280×720 canvas, colour/gradient/photo background, text/photo/shape layers, 4 layouts, duration-badge overlay (preview only), JPG stepped to ≤2 MB, PNG. Unit tests pass; browser spec passed. |
| 14 | Certificate Designer | /certificate-designer | 2 | done | 4 templates, A4/Letter, landscape/portrait, logo, 2 signatures, seal; PNG + PDF (pdf-lib, exact page size) at 300/150 dpi; many names (≤200): one PDF (shared background + per-name overlay) or ZIP of PNGs. Unit tests pass; browser spec passed. |
| 15 | Online Chart & Graph Maker | /chart-maker | 2 | done | Chart.js 4 (dynamic import); 10 chart types, editable table (8 series × 100 rows), CSV/TSV paste with bad-cell flags, value labels, PNG (2×, white/transparent) + JPG + CSV export. Logic unit-tested; browser spec passed. |
| 16 | Favicon Generator | /favicon-generator | 2 | done | Image (PNG/JPG/WebP/SVG via <img>) or letters/emoji; own ICO writer (16/32/48 PNG entries), PNG set, opaque Apple icon, site.webmanifest, README + HTML snippet, ZIP (jszip). ICO layout unit-tested. |
| 17 | Text to Animated GIF | /text-to-gif | 2 | done | 7 effects, live preview (paused for reduced motion), reuses existing GifBuilder/gif.worker (gifenc), ≤ 200 frames, ≤ 800 px. No transparent background (existing encoder has no transparency option; stated in UI/FAQ). |
| 18 | Barcode Generator | /barcode-generator | 2 | done | JsBarcode (dynamic import, types/jsbarcode.d.ts); 14 formats, GS1/UPC-E/MSI check digits computed + verified, contrast/inversion warnings, SVG + PNG (1–4×), batch ZIP ≤ 500. Check digits unit-tested. |
| 19 | QR Code Scanner | /qr-code-scanner | 2 | done (camera not testable headless) | jsQR (dynamic import) on uploads/paste at several scales + inverted; camera via getUserMedia only after click, stops on result/hidden/unmount, camera switch; parses URL/Wi-Fi/vCard/MECARD/mailto/MATMSG/tel/SMS/geo; links open only after confirm.  Fix 2026-12-01: arriving via an in-app link (e.g. from /tools) kept the previous page’s camera=() policy, so the camera was refused; Start camera now reloads the page once when the policy blocks it, then starts automatically (tests/browser/new-tools-qr-camera.spec.ts, fake camera end-to-end scan verified). |
| 20 | Online ZIP File Creator | /zip-file-creator | 3 | done | JSZip; files + folders (input + drag-drop), reorder/rename/move/remove, safe unique paths (`lib/new-tools/archive-paths.ts`), Store/6/9, ≤2,000 files/1 GB. Unit tests pass; browser spec passed. |
| 21 | ZIP & RAR File Extractor | /zip-rar-extractor | 3 | done | ZIP via JSZip (password ZIP falls back to libarchive); RAR4/RAR5/7z/TAR(.gz/.bz2/.xz) via libarchive.js worker at /engines/libarchive; single .gz via DecompressionStream. Sanitised paths, zip-bomb/size guards, safe previews (SVG only as data: URL in img). RAR4/RAR5/7z/encrypted-RAR fixtures (libarchive test suite, BSD-2) verified in Node. Encrypted RAR/7z cannot be decrypted (clear message). browser spec passed. |
| 22 | Batch File Renamer | /batch-file-renamer | 3 | done | Rule pipeline (replace/regex, remove, prefix/suffix tokens, numbering, case, spaces, extension), sort, conflict checks + auto-fix, ZIP of renamed copies + CSV (formula-safe). Unit tests pass. |
| 23 | EPUB to PDF Converter | /epub-to-pdf | 3 | done | JSZip + DOMParser (detached) → blocks → own layout engine → pdf-lib; cover/title page, linked contents page, page numbers, bookmarks, metadata; DRM refused; Liberation Sans (OFL, copied from pdfjs-dist to public/fonts) or Times; unsupported chars shown as “?” and listed. End-to-end conversion verified in Node with xmldom; canvas image conversion (GIF/WebP/SVG) only runs in the browser and was not exercised by the spec (no fixture EPUB with GIF/WebP/SVG images). |
| 24 | PNG/JPG to SVG Converter | /png-to-svg | 3 | done | imagetracerjs in a module worker; 6 presets; paths-only SVG; separate labelled "embed raster" download; traced at ≤1,600 px; 2-min timeout + cancel. Unit tests pass (Node tracing). |
| 25 | Online 3D Model Viewer | /3d-model-viewer | 3 | done | three 0.187 loaded via import(); GLB/glTF (+meshopt), OBJ+MTL, STL, PLY; Draco/KTX2 → clear message; companion files by name, external URLs never fetched; screenshot, full screen, animation. Unit tests for helpers only. |
| 26 | Image to Excel Converter | /image-to-excel | 3 | done | Self-hosted Tesseract (same engine as Image to Text); word boxes → rows/columns; editable grid; XLSX (ExcelJS, numeric cells) + CSV (formula-safe). Unit tests for table/number logic; recognition quality not verified in a browser. |
| 27 | Resume Builder | /resume-builder | 4 | done | 3 templates, A4/Letter, live SVG preview from the same layout engine as the PDF; pdf-lib standard fonts (real text, multi-page, kept headings); non-WinAnsi characters shown as ? with a warning (no Unicode font added); JSON export/import, localStorage draft. Unit-tested. |
| 28 | Flowchart Maker | /flowchart-maker | 4 | done | @xyflow/react 12 via next/dynamic (ssr:false); 6 shapes, resize, labelled edges, undo/redo 60, snap, minimap, keyboard/touch "connect" form; own SVG export + 2× PNG + JSON import with validation; localStorage draft. Unit-tested (SVG/JSON). |
| 29 | Presentation Maker | /presentation-maker | 4 | done | 7 layouts, 5 themes + accent, bullets with levels, images ≤10 MB (scaled to 1920 px), notes, present mode (fullscreen/keys/swipe); PPTX via pptxgenjs (editable text, notes); PDF = one JPEG image per slide (text not selectable, stated in FAQ); JSON save/load; draft drops images if storage is full. Unit-tested (layout, PPTX, JSON). |
| 30 | Excel Formula Builder | /excel-formula-builder | 4 | done | 52 functions in 7 categories; criteria builder, range/sheet validation and quoting, $ toggle, , or ; separator, explanations, worked examples computed from their data, compatibility notes. Unit-tested. |
| 31 | Citation Generator | /citation-generator | 4 | done | APA 7, MLA 9, Harvard (Cite Them Right); book, chapter, journal, web page, news, video; author/et al. rules; optional case conversion; rich + plain copy; sorted list (localStorage) with TXT/HTML download. |
| 32 | Time Zone Converter | /time-zone-converter | 4 | done | Luxon + browser IANA data; DST per date; gap/overlap detection with occurrence choice; up to 12 targets (localStorage); 24 h planner (23/25 rows on change days); copy summary. |
| 33 | AI Image Generator | — | 5 | removed | Removed 2026-11-30 at the owner’s request: needs a paid OpenAI API key (no free tier). Page, API route, logic, content and tests deleted. |
| 34 | AI Object Remover | /ai-object-remover | 5 | done | MI-GAN pipeline v2 in a WASM worker (lib/new-tools/inpaint). Mask convention verified by inference: 0 = fill, 255 = keep; any image size. Model cached + SHA-256 checked; 404 → "npm run setup:inpaint-model" message. Brush/eraser/undo/redo/zoom, repeat passes, hold-to-compare, PNG/JPG. Working size ≤16 MP desktop / 8 MP phone (scaled photos say so). Unit + real Node inference tests pass. |
| 35 | E-commerce Product Photo Maker | /product-photo-maker | 5 | done | Reuses workers/background.worker.ts unchanged (BiRefNet Lite, same protocol as BackgroundRemover). Presets 2000/1600/1080 sq, 1080×1350, 1920×1080, custom 100–4000; white/grey/colour/gradient/image/transparent backdrop; fill %, centre/bottom; ground/drop/reflection shadow; erase/restore brush; JPG/PNG/WebP; batch ≤10 + ZIP. |
| 36 | Photo to Sticker Maker | /photo-to-sticker | 5 | done | Same cutout worker; trimmed subject ≤2048 px; exact-EDT outline (die-cut) or circle/rounded badge, thickness/colour/padding/shadow; erase/restore brush; PNG full size, PNG 512, WebP 512 stepped down toward ≤100 KB with honest size report. |
| 37 | AI Detector | — | 5 | removed | Removed 2026-11-30 at the owner’s request: needs a paid Sapling API key. Page, API route, logic, content and tests deleted. |
| 38 | Plagiarism Checker | — | 5 | removed | Removed 2026-11-30 at the owner’s request (web check needs a paid Brave Search key). Page, API route, logic, content and tests deleted. |
| 39 | Online Sitemap Generator | /sitemap-generator | 5 | done | Server crawler (lib/new-tools/server/crawler.ts + safe-fetch.ts): SSRF checks incl. DNS + redirects, pinned connection, robots.txt, ≤300 pages/55 s, 5 crawls/10 min per IP, 2 concurrent. Tested against local servers (unit tests); not tested against a live public site. |
| 40 | Broken Link Checker | /broken-link-checker | 5 | done | Same crawler; ≤50 pages, ≤500 links, HEAD then GET fallback, CSV export (formula-injection safe). Tested with local servers; not against live sites. |

## Decisions
- Directory categories: calculators, converters, testers, file utilities (ZIP, renamer, 3D viewer), builders and text/AI checkers → **Utilities**; image/design tools → **Images**; EPUB to PDF → PDF (and Convert by its slug); Image to Excel, Excel Formula Builder → Office (Excel); Presentation Maker → Office (PowerPoint).
- Search keywords avoid words that existing directory tests depend on. The QR Code Scanner necessarily matches a "qr code" search, so that search now returns 2 tools (the generator stays first).
- Work is split across 10 parallel subagents after the foundation (each owns a fixed set of tools and files); only the main session edits shared files, installs packages or runs production builds. Builds and the browser regression run happen in the main session as agents finish.

## Batch checkpoints
- **Batch 1** (13 tools incl. Time Zone + Citation): eslint clean on all files; 37/37 unit tests (batch1a/1b/1c).
- **Batch 2** (8 tools): eslint clean; 29/29 unit tests (batch2a/2b).
- **Batches 3–5**: unit tests batch3a 12, batch3b 17, batch4 13, batch5a 14, batch5b 13 — all pass.
- Production builds were run once all agents finished (earlier builds were not meaningful while other agents' files were half-written).

## Final verification (2026-11-30, all 40 tools)
- `npm run typecheck` pass · `npm run lint` pass · `npm test` **237/237** pass (97 existing + 140 new, incl. tests/new-tools.test.mjs wiring/SEO checks).
- `npm run build` pass, no warnings (one autoprefixer warning in zip.module.css fixed). Existing pages' first-load JS within +0–1 kB of the baseline after moving analytics to `lib/new-tools/slugs.ts`; `/tools` 121 → 129 kB (40 more searchable entries). Heavy libraries load only on their own pages.
- **SEO regression** (baseline build of the pre-change code vs new build, both with production SEO env): 109 existing URLs checked — 107 identical in status, title, description, canonical, robots, Open Graph, H1 and JSON-LD; `/tools` ItemList and `/llms.txt` differ only by the 40 appended tools. Sitemap 102 → 142 URLs, none removed, no existing lastmod changed.
- **New pages**: all 40 return 200 with a unique title and description, canonical `https://www.editgoo.com/<slug>`, one H1, JSON-LD, indexable; all 40 are in the sitemap and the `/tools` directory.
- **Headers/APIs**: `camera=(self)` only on `/qr-code-scanner`; AI routes return `{configured:false}` without keys; crawler routes refuse 127.0.0.1, ::1, 169.254.169.254, `file://`, non-standard ports and foreign Origins.
- **Browser tests** (system Chrome, desktop + Pixel 7, production build on :3101): new-tools specs **174/174 pass** (batch5b runs the real MI-GAN and BiRefNet models). First runs failed only on spec locator mistakes (Next.js route announcer also has role="alert", label text including textarea content, `type=search` role, an invalid example `ZZZZ1` that is actually a valid Excel name); specs were corrected, no tool bug found.
- **Existing regression specs** (all except background-*): 444 passed, 14 skipped, 8 failed. 6 failures are title assertions in `everyday-tools.spec.ts`/`everyday-media.spec.ts` for QR Code Generator, Image to Text and Video Compressor — those titles were changed by the pulled commits (458e2a7 / a447e97), the page files are identical to HEAD, so the local specs are stale (not caused by this work). 2 were timeouts of heavy AI tests under parallel load (AI upscaler, hosting-mime background removal on mobile); both pass when run alone.
- **Not verified**: real calls to OpenAI / Sapling / Brave (no keys), crawls of live public websites, camera QR scanning (headless), sound output of timer/Morse, real mouse hardware report rate, visual design review by a person.
- `next-env.d.ts` restored after builds.

## Follow-ups for the owner
- (Privacy Policy follow-up dropped: the paid-API tools were removed, see below.)
- Update the 6 stale title assertions in the local specs if you want the regression suite green.
- On the server, `npm install` runs `scripts/setup-inpaint-model.mjs` (28 MB MI-GAN download, non-fatal) and `copy-new-tool-engines.mjs`.

## Removal of the paid-API tools (2026-11-30, at the owner's request)
- Removed **AI Image Generator**, **AI Detector** and **Plagiarism Checker**: none of their APIs has a usable free tier (OpenAI Images: pay per image; Sapling API: metered; Brave Search: no free plan, card + $5 monthly credit).
- Deleted: their pages, `app/api/tools/{ai-image-generator,ai-detector,plagiarism-checker}`, components, logic, content files, `lib/new-tools/server/{openai-images,sapling,brave-search}.ts`, the daily-limit helpers in `lib/new-tools/server/limits.ts`, their unit and browser tests, and the 7 env lines in `.env.example` (now identical to HEAD). The shared client helpers moved to `components/new-tools/web-crawl/` (used by the sitemap generator and broken link checker).
- Registry, slugs, content index and icons now list **37** tools; Citation Generator's related tools no longer point to the plagiarism checker. Existing spec counts: All 110, Images 29, Utilities 33.
- Checks after removal: typecheck pass, lint pass, `npm test` 234/234, build pass; the three URLs and their API routes return 404 and are not in `/tools` or `llms.txt`; browser specs for the crawler tools and the directory (70 tests) pass.
- The "Follow-ups for the owner" note about the Privacy Policy no longer applies (no tool sends text to a third-party API now). The sitemap/broken-link crawlers fetch only the public site the user enters.

## Pull of origin/main (2026-12-01)
- Pulled e5f90ad ("Add sitewide image accessibility regression tests") and 1afb626 ("Optimize five high-demand tools with keyword-driven SEO"): fast-forward with autostash, no conflicts (they touch `lib/content-revisions.ts`, `lib/priority-tool-content.ts`, `tests/browser/image-alt.spec.ts`, none of which this work changed). Uncommitted work backed up first to `D:\File-craft-backup-2026-11-30\pre-pull-20261201-0016.tar`.
- After the pull: typecheck pass, lint pass, `npm test` 234/234, production build pass, new `image-alt.spec.ts` with `TEST_INDEXED_IMAGE_ALT=true` passes 4/4 on 139 sitemap pages (incl. the 37 new tools; no missing alt text).
- `tests/new-tools-batch5a.test.mjs`: the link-scanner speed check allowed 2 s and failed once under full-suite load (it took 2.5 s); measured scaling is linear (~0.45 s per 20,000 tags), so the limit is now 10 s.

## Edit PDF: in-place text editing (2026-12-01, owner request)
- Before: selecting text on the page only outlined it; the text was edited in the side panel's "Text content" box.
- Now (`components/PdfEditor.tsx`, new `components/pdf-inline.module.css`): clicking a text object opens an editor box on the page over that text, with its font size, bold/italic and colour, at the export width (wraps like the PDF). Enter applies, Shift+Enter adds a line, Esc restores text and formatting. Add text opens the box with the placeholder selected.
- The side panel no longer shows a text box for text objects (a hint replaces it; rotated added text, which cannot be edited on the page, keeps the panel box). Panel controls (font size, Bold, Italic, colour, position, Apply/Replace, Delete) keep the page editor open and change it live; Apply/Replace or Enter applies text and formatting together. A press anywhere else (page, toolbar, export) applies a changed edit first. Unchanged text is never replaced, so it keeps its original font.
- Why the panel keeps the editor open: applying an edit shows the "Rendering the actual edited preview..." status above the panel, which moved the panel under the pointer and made the next click (e.g. Bold) miss.
- Tests: `tests/browser/edit-pdf-inline.spec.ts` (5 tests, desktop + mobile) plus the existing PDF editor specs (advanced.spec text test, advanced-interactions PDF test, advanced-errors image-only PDF, hosting-mime PDF): 18/18 pass. Lint, typecheck and build pass.

## Edit PDF: edited text keeps its look and position (2026-12-01, owner request)
- Problem: an edited line moved slightly up/down and turned black Helvetica. Cause: the editor deleted the original text and drew new text with pdf-lib at the object's bounds bottom (not its baseline), with a rounded font size, colour `#11182e`, no bold/italic and Helvetica.
- Now (`lib/advanced/pdf-engine.ts`, `components/PdfEditor.tsx`): `inspectPdf` reads each text object's fill colour, font name, bold/italic, family (sans/serif/mono) and drawn size (font size × text matrix). Editing an original line records `edits.texts[id]` instead of delete + add. On export the text object itself is changed with PDFium `FPDFText_SetText` (same font, colour, size, baseline), then read back to confirm; colour, size and position changes are applied to the same object. If the PDF's embedded font does not contain a typed letter (only letters already drawn with that font are used), or bold/italic is changed, the object is replaced by the closest standard font (Helvetica/Times/Courier, bold/italic) at the same baseline, colour and size, and the editor shows a notice.
- The page editor shows the original colour, size, style and font family; the panel shows only X/Y position for original text (width/height/rotation do not apply to a text line).
- Tests: `tests/browser/edit-pdf-inline.spec.ts` now also checks colour (blue stays blue), same font object and exact baseline/size after export, and the embedded-subset in-place and fallback cases; with the existing PDF editor specs 22/22 pass (desktop + mobile). Lint, typecheck, `npm test` 234/234 and build pass.

## Edit PDF: text on an image can be edited (2026-12-05, owner request)
- Problem: text drawn on an image could not be edited. Two causes: (1) the click boxes stacked in drawing order, so an image drawn after the text covered the text's box; (2) text inside a group (form XObject, as Canva/Illustrator exports often do) was not listed at all, and PDFium does not save changes made inside a group.
- Now: `components/PdfEditor.tsx` renders text click boxes above image boxes. `lib/advanced/pdf-engine.ts` reads groups: `inspectPdf` opens every group in its in-memory copy (objects move onto the page at the group's place, with the group matrix applied to them and their clip paths) and lists grouped text/images with page coordinates; ids are `page:index/child[/child]` (top-level ids unchanged). On export only the groups that contain an edited or deleted object are opened, then the object is edited as before; untouched groups stay as they are. `fontCharacters` also reads text inside groups. Opening a group renders identically (0 differing pixels on a scaled, clipped test group).
- Not covered: text that is part of the image pixels (needs OCR).
- Tests: the existing PDF editor specs (edit-pdf-inline, advanced-interactions, advanced-errors) 14/14 pass on desktop Chrome; manual checks with image-under-text, image-over-text, grouped and scaled+clipped grouped PDFs.

## Batch 6: 11 utility tools (2026-12-03, owner request)
Font Generator (/font-generator), Spell Checker (/spell-checker), World Clock (/world-clock), Text Difference Checker (/text-difference-checker), Loan Calculator (/loan-calculator), Avatar & Character Maker (/avatar-maker), Actual Size Online Ruler (/online-ruler), Currency Converter (/currency-converter), What Is My IP (/what-is-my-ip), Website Outage Checker (/website-outage-checker), DNS Checker (/dns-checker). Same pattern as the 37 tools above (registry batch 6, category Utilities, NewToolPage, content files, icons); URLs are /<slug> like the other new tools.
- Client-side: font maps (Unicode), nspell + English Hunspell dictionary (static files in `public/dictionaries/en/`, fetched only on the Spell Checker), Intl.DateTimeFormat world clock, jsdiff text diff (dynamic import), loan EMI/amortization, original SVG avatar parts (PNG via canvas), card-calibrated ruler (localStorage, rescaled when devicePixelRatio changes), DNS-over-HTTPS from the browser (dns.google + cloudflare-dns.com, both send CORS headers).
- Currency: Frankfurter (ECB rates) via `https://api.frankfurter.dev/v1/latest?base=EUR`; `api.frankfurter.app` now 301-redirects there without CORS headers, so it is only the second fallback. Rates cached 6 h in localStorage, stale cache shown with a notice when offline. ECB list has ~30 currencies (no PKR/AED/SAR).
- Server routes: `app/api/tools/what-is-my-ip` (GET; `clientIp()` from `lib/new-tools/server/limits.ts`, same X-Forwarded-For method as the other routes; no-store, not logged) and `app/api/tools/website-outage-checker` (POST; origin check, `parseUserUrl` + `createSafeFetch` SSRF protection reused from the crawlers, 10 s timeout, no body download, 20 checks / 10 min per IP, 8 concurrent).
- Shared files (additions only): `lib/new-tools/registry.ts` (`NewToolBatch` gains `6`; 11 entries), `lib/new-tools/slugs.ts` (11 slugs), `lib/new-tools/content/index.ts` (11 imports/entries), `components/new-tools/icons.ts` (1 import line, 11 icons). `package.json`: `diff@9.0.0` (BSD-3-Clause), `nspell@2.1.5` (MIT). Dictionary files from `dictionary-en@4.0.0` ((MIT AND BSD), SCOWL/Hunspell en_US; licence in `public/dictionaries/en/LICENSE.txt`); not an npm dependency. New `types/nspell.d.ts`.
- Tests: `tests/new-tools-batch6.test.mjs` (12 unit tests), `tests/browser/new-tools-batch6.spec.ts` (13 tests). Existing tests updated for counts only: `tests/new-tools.test.mjs` 37 → 48 tools and batch 6 allowed; directory counts in `tests/browser/advanced-directory.spec.ts` (All 110 → 121) and `tests/browser/everyday-tools.spec.ts` (Utilities 33 → 44).
- Currency Converter changed (2026-12-03, owner request: PKR + Google-like rates). Google offers no rate API and its pages may not be scraped, so the page now calls Editgoo's own `app/api/tools/currency-rates` (GET), which serves one table cached 1 h in the process: Open Exchange Rates (hourly) when the server env var `OPENEXCHANGERATES_APP_ID` is set (free plan, 1,000 requests/month), else ExchangeRate-API open access (`open.er-api.com`, no key, daily, attribution link shown), else fawazahmed0 currency-api (CC0, daily, jsDelivr + Cloudflare Pages mirrors). ~160 ISO currencies incl. PKR/AED/SAR (crypto filtered out). Frankfurter/ECB no longer used. Content, registry description/keywords and tests updated.

## Continue with Google on login and register (2026-12-05, owner request)
- Button "Continue with Google" below the Log in / Create account button (after an "OR" line) on /login and /register (`components/AuthForm.tsx`, styles in `app/account-entry.css`), with a line that continuing accepts the terms and privacy policy.
- OAuth 2.0 authorization code flow with PKCE, no new package: `lib/google-auth.ts`, `app/api/auth/google/route.ts` (start; state + verifier in a 10-minute httpOnly cookie) and `app/api/auth/callback/google/route.ts` (checks state, exchanges the code at Google's token endpoint, checks the ID token's issuer, audience, expiry and `email_verified`). A verified email signs in to the existing account with that email, or creates a free account (random unknown password, so it signs in with Google). Same session cookie as email login. No schema change.
- Env vars (server-side only): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (documented in `.env.example`). Redirect URI: `<NEXT_PUBLIC_SITE_URL>/api/auth/callback/google` in production, the request origin in development. Without them the button returns to the page with "Google sign-in is not configured yet."
- Tests: manual browser checks (button on both pages, desktop + mobile; not-configured message; callback refuses a missing/mismatched state and reports a cancelled sign-in). Existing auth-ui, account-ui, accessibility and session specs 13 passed / 1 skipped. The full Google round trip needs real credentials.

## Resume Builder: start cards, update an existing resume, 112 designs (2026-12-05, owner request)
- The tool opens on two cards: "Update existing resume" and "Create custom resume" (plus "Continue your saved draft" when this browser has one; the draft is now saved only once the editor is open).
- Update existing resume: upload a PDF (pdf.js text layer), Word .docx (mammoth, already a dependency), .txt or a JSON saved from the tool. `lib/new-tools/resume-import.ts` (`resumeFromText`) reads the name, job title, email, phone, location and links from the top lines, finds section headings (summary, experience, education, skills, projects, certifications, languages, awards/interests/volunteering... as custom sections), and splits entries by dates, bullets and title/subtitle lines. It is a best guess; the page asks the person to check every field. Scanned (image-only) PDFs and old .doc files get a clear message. Files are read in the browser only.
- Designs: 4 new layouts in `lib/new-tools/resume-builder.ts` (Executive: name left, contact right, shaded headings; Minimal; Right sidebar; Bold: full-height coloured side column with white text) next to Classic, Modern and Compact, and 16 colours (`PALETTE`; `ACCENTS` is now these 16). `DESIGNS` = 7 layouts × 16 colours = 112, shown as a gallery with small drawings and layout filters. Existing JSON files and the three old layouts are unchanged.
- Page content (`lib/new-tools/content/resume-builder.ts`): step 1, step 3 and the "At a glance" lines now describe the start cards and the 112 designs.
- Tests: `tests/browser/new-tools-batch4.spec.ts` resume tests open the editor through "Create custom resume" → "Load example", and a new test covers the start cards, a .txt import and the 112 designs (4/4 pass). Unit tests batch 4 pass. Manual checks: a PDF resume and a Word resume filled in correctly; all layouts render.

## Resume Builder: better import and real design previews (2026-12-05, owner request)
- Import (`lib/new-tools/resume-import.ts`), after a real two-column-style PDF resume came in with only 3 sections:
  - Headings in capitals with extra words are found by keyword ("TECHNICAL SKILLS & CORE COMPETENCIES", "KEY TECHNICAL PROJECTS", "PROFESSIONAL TRAITS", "PERSONAL INFORMATION"). Every word must be a section word or a filler word, so job titles and companies in capitals ("EDUCATION CONSULTANT", "ACME TECHNOLOGIES LTD") are not headings.
  - `pdfLines` joins a wrapped bullet line to its bullet (same indent, font and size, close below), so a wrapped line starting with a capital no longer starts a new job.
  - A title whose dates are on the next line ("HSSC — College" / "2017 – 2019") starts its own entry; a section that is only a list ("A | B | C") becomes one entry with one item per line.
  - The line under the name without contact details is kept whole as the job title; a name in capitals is title-cased.
  - Links stored in the file are used: PDF link annotations and Word hyperlinks (mailto: fills an empty email; tel: is ignored). Word files are now read with mammoth `convertToHtml` (paragraphs, list items as bullets, links; pictures skipped) instead of plain text.
  - The success message lists the section names it found.
- Design gallery (`ResumeBuilder.tsx`): each of the 112 cards now shows a real page 1 of a filled example resume (`galleryResume()` in `lib/new-tools/resume-builder.ts`) drawn by the same layout engine as the preview and PDF, as an SVG image (blob URL, made once per design and paper, only when the card scrolls near view). Bigger cards (3 per row on desktop, 2 on phones), layout name plus colour name with a colour dot, a check badge on the chosen design and a "Use this design" label on hover. Both font metrics load up front because Classic and Executive designs use the serif font. The gallery is memoised, so typing does not re-render it.
- Tests: unit tests for headings, wrapped PDF bullets, dates, links, list sections and the filled gallery page (batch 4: 15/15 pass); the browser test also checks the gallery images and the layout filter (resume tests 4/4 pass). Full `npm test`: 254/256, the 2 failures are the earlier qr-scanner "scan scales" and new-tools "online-timer faqs" tests from pulled code. No new packages.
- Owner request: the green "Filled in from … sections" box after an upload is no longer shown on the page. The same text is announced to screen readers through a hidden status line (`styles.srOnly`, kept mounted on every screen). The "no sections were recognised" notice and error messages still show. Browser test updated (resume tests 4/4 pass on port 3000).
- Owner request ("show the full detail"): in a resume of 2+ pages the preview pages overlapped. Chrome sized the `.pages` grid rows shorter than the SVG pages, so each page covered most of the one before and only ~150px of each page showed. This was there before, hidden because the example resume has one page. `.pages` is now plain block flow with a 16px margin between pages, and each page SVG has an explicit `aspect-ratio`. The PDF itself was always complete.
- Layout engine: the wrapped lines of one bullet now stay on one page (`keep`), so a page no longer starts with the last words of a sentence. This changes page breaks in the PDF in the same way.
- New browser test: a long imported resume gives 2+ preview pages, each starting below the end of the one before (it fails with the old CSS). Resume browser tests 5/5 and batch 4 unit tests 15/15 pass.

## Resume Builder: 27 fonts (2026-12-06, owner request: "add every text style")
- The Font menu went from 3 fonts to 27, grouped as Sans-serif (15), Serif (11) and Monospace (1):
  - Sans-serif: Carlito (like Calibri), Fira Sans, Helvetica, Inter, Lato, Liberation Sans (like Arial), Montserrat, Nunito, Open Sans, Poppins, PT Sans, Raleway, Roboto, Source Sans 3, Work Sans.
  - Serif: Caladea (like Cambria), Crimson Text, EB Garamond, Gelasio (like Georgia), Libre Baskerville, Lora, Merriweather, Playfair Display, PT Serif, Source Serif 4, Times.
  - Monospace: Courier.
- Helvetica, Times and Courier are still the standard PDF fonts (ids `sans`, `serif`, `mono`, unchanged). The other 24 are TrueType files served by the site, in regular, bold and italic. Liberation Sans reuses the existing `public/fonts/LiberationSans-*.ttf`. The other 23 families are new in `public/fonts/resume/` (69 files, 13.6 MB), unmodified files from Google Fonts.
- Licences: all 23 new families are SIL Open Font License 1.1, which allows commercial use and embedding in PDFs. The licence texts are in `public/licenses/<Family>-OFL.txt` (23 new files, from github.com/google/fonts). No new npm packages: `@pdf-lib/fontkit` was already a dependency.
- How it works (`lib/new-tools/resume-builder.ts`, `components/new-tools/resume-builder/ResumeBuilder.tsx`):
  - A font's three files (0.2–1.7 MB) are fetched only when it is chosen. They are added to the page with `FontFace` for the preview and measured with fontkit, so the preview breaks lines where the PDF does.
  - The downloaded PDF embeds the chosen font as a subset (`resumeFonts`, `buildResumePdf(lib,resume,custom?)`), so the text stays real, selectable text.
  - Text is limited to WinAnsi characters, as before. If a font lacks one of them, `fitText` uses a stand-in (for example ƒ → f, € → EUR) or `?`, so no letter is drawn as an empty box.
  - While a font loads, the preview keeps the last pages and Download PDF waits. If the files cannot be loaded, the page says so and suggests another font.
  - Saved drafts and JSON files store the font id. An unknown id falls back to Helvetica. Choosing a design still sets that design's font (Helvetica or Times), as before.
- Tests:
  - New unit test: every font has its files and licence, each TTF font embeds in the PDF with a ToUnicode map, and missing letters are replaced. Batch 4: 16/16 pass.
  - New browser test: 27 options in 3 groups; Lato shows in the preview and is embedded in the downloaded PDF; Courier switches back. Resume browser tests: 6/6 pass on port 3100.
  - Manual check: a real 3-page PDF resume previewed in Lato, Playfair Display, Montserrat, EB Garamond, Carlito and Courier. Each was ready in 1–1.6 s on the dev server, with no console errors.
  - ESLint is clean. `npm run typecheck` shows only the existing `@zxing/library` error (fixed by `npm install`).

## Pro membership + AI Chatbot Builder (2026-12-09, owner request, branch `paid-tools`)
- Pricing (`components/Pricing.tsx`): the Pro card now sits between Free and Let's Talk with a "Most Popular" badge, "$3.99 / month" (one payment for one month, no automatic renewal) and only features that exist (the AI Chatbot Builder items and 500 MB uploads). Free is unchanged. The note "Paid checkout is currently unavailable" shows only while no payment provider is configured; `/api/plans` now reports `purchasesEnabled` from the server config instead of a fixed `false`. Styles: a small appended block in `app/design-system.css` (`.has-pro`, `.pro-card`, `.popular-badge`, `.btn-pro`).
- Payment (`lib/billing/lemonsqueezy.ts`, `app/api/billing/checkout`, `app/api/billing/webhook`): hosted Lemon Squeezy checkout with the user id in custom data. Pro is granted only by the `order_created` webhook after its HMAC-SHA256 `X-Signature` is verified, the order is `paid` and the variant matches; `order_refunded` (full refund) revokes it. Test-mode orders are ignored unless `LEMONSQUEEZY_TEST_MODE=true`. See "Monthly Pro membership" below for how a payment becomes Pro.
- AI Chatbot Builder (`/ai-chatbot-builder`, registered in `lib/new-tools/registry.ts` + `slugs.ts`, content, icon): Pro-only on every API route (`lib/chatbot/server/access.ts` `requirePro`). Up to 10 chatbots, 50 documents each; branding (2 colors, PNG/JPG/WebP logo ≤ 200 KB, welcome message); test mode (kept out of analytics); publish/unpublish; embed script `public/chatbot-widget.js` (shadow DOM, text only, CORS routes under `app/api/chatbot-widget/`); chat history and basic analytics (conversations, questions, unanswered, 14-day chart).
- Uploads: PDF, DOCX, TXT up to 500 MB, checked in the browser and on the server (extension, MIME, size, then magic bytes). Resumable 4 MB chunks (`PUT ?offset=`), per-chunk retries, a Retry button that resumes from the bytes the server holds, progress with sizes. Success is shown only after the server confirms the finished upload. Parts are written to `CHATBOT_UPLOAD_DIR` (default system temp) and deleted after text extraction, which runs in a separate Node process (`scripts/chatbot-extract.mjs`: pdfjs-dist, mammoth, streamed TXT) so a large file cannot exhaust the web server. Up to 3 million characters are indexed per document and 20,000 passages per chatbot.
- AI: self-hosted Ollama only (`lib/chatbot/server/ai.ts`), embeddings stored as Float32 blobs in MySQL and searched by cosine similarity in Node (`lib/chatbot/rag.ts`); MySQL has no vector type and pgvector would need Postgres. Without `OLLAMA_URL` the builder says the AI server is not configured, documents stop at "Failed: … Select Retry" with their text kept, and chats return 503.
- Shared files touched (backward compatible): `components/new-tools/NewToolPage.tsx` (optional `offer` prop so the paid tool's JSON-LD is not marked free), `app/api/plans/route.ts`, `app/design-system.css`, `sql/schema.sql` (7 new tables, header comment), `.env.example`.
- No new packages. Used existing: pdfjs-dist (Apache-2.0), mammoth (BSD-2-Clause), mysql2 (MIT). External software to install: Ollama (MIT); models qwen2.5:7b-instruct and nomic-embed-text (Apache-2.0).
- Instant upgrade (owner request, same day): with `PRO_INSTANT_UPGRADE=true` (server env), "Upgrade to Pro" calls `POST /api/billing/instant-upgrade`, which adds one month to the user's `pro_memberships` row at once, without payment (no `payments` row), and shows the same success popup. The pricing page then says "For now, Upgrade to Pro activates Pro right away. No payment is taken." Signed-in users only, same-origin only. Unset or `false` restores the paid flow. Enabled in the local `.env.local`; not set in production unless the owner adds it in hPanel. Browser check: free user → click → Pro, header shows Pro plan, builder opens (9/9).

### Monthly Pro membership (same day, owner request)
- One Pro membership covers every tool: $3.99 buys one month. `pro_memberships.expires_at` = now + 1 month; paying again while Pro is active adds a month to the current expiry (`lib/plan.ts` `extendPro`). A full refund takes that month back (`shortenPro`).
- One place decides the plan: `lib/plan.ts` `getUserPlan` / `isPro` (expiry checked in SQL on every request, no cron). Used by `/api/auth/me` (`plan`, `planName`, `proExpiresAt`), `/api/plans`, `/api/billing/status` (new), the chatbot APIs (`lib/chatbot/server/access.ts`) and the public widget (`PRO_ACTIVE_SQL`).
- Webhook (`applyEvent`): every order is stored in `payments` with `status` pending / paid / failed / refunded. Pro is granted only when a verified `paid` order flips `granted` 0→1 (one grant per order, so replays and duplicates do nothing). A late pending/failed event never downgrades a paid row; a refunded row stays refunded.
- Success popup (`components/billing/ProWelcome.tsx`, native `<dialog>`: focus moves in, Esc and ✕ close it, focus returns): shown only after `/api/billing/status` confirms the order is paid and granted. After the Lemon Squeezy redirect (`/pricing?checkout=done`) the page polls every 3 s and shows "Payment processing…", an error for a failed payment, or a slow-confirmation note after 90 s. Shown once per payment (`localStorage` key `editgoo:pro-welcome:<payment id>`).
- Database: new `pro_memberships`; `payments` (not released before) now has `status` pending/paid/failed/refunded, `granted`, millisecond timestamps. `npm run db:init` creates both. The existing `subscriptions` table is unchanged (still written as `free` at sign-up).

### Multiple files on batch-suitable catalog tools (same day, owner request)
- `lib/plan-limits.ts`: Free stays exactly as before (12 files, 15 MB per file, 45 MB per task); Pro gets 30 files, 50 MB per file, 200 MB per task. These are browser limits (the files never leave the device), chosen so a phone or laptop can hold the inputs and outputs in memory.
- Pro only (owner request, same day): signed-out and Free users keep the single-file tool exactly as before ("Choose file", "Replace file", no capacity line). For signed-in Pro users, 34 single-file catalog tools (`BATCH_TOOLS`) accept several files and apply the same options to each: compress/rotate/number/watermark/grayscale/repair/flatten PDF, remove blank pages, PDF to text/JPG/PNG/Word/Excel/PowerPoint, text/TXT/DOCX/HTML/XLSX/CSV/PPTX conversions, image format conversions, resize/rotate/compress image, strip metadata.
- `components/tool-workspace/CatalogWorkspace.tsx`: "Choose Multiple Files", capacity line ("3 / 12 files · 0.2 MB / 45 MB"), refused files listed with the reason, a queue of 2 at a time (`runQueue`), a status per file (`BatchCard.tsx`: Queued / Processing / Done / error + Retry, remove), a download on each card and "Download all as ZIP" (JSZip, already a dependency). One file still gives the old single result. `lib/browser-engine.ts` `processFile` takes an optional `limits` argument (default = the old Free numbers, same messages).
- Not batch: tools that already take several files (merge, images to PDF/PPTX, compare, HEIC/WebP converters, GIF maker, ZIP creator, renamer), tools that need per-file choices (split, page ranges, crop, forms, metadata, protect/unlock), calculators/generators/editors and the heavy AI/video tools.
- Tests: `tests/plan-limits.test.mjs` (Free numbers unchanged, selection rules, queue of 2 with one failure). End-to-end (production build, sandbox webhooks): 52/52 for payment states, renewal, duplicates, refund, expiry, popup and batch; chatbot 50/50.

### Paid filter in All Tools + "Upgraded" on the Pro card (same day, owner request)
- `lib/directory.ts`: new `Paid` category (last chip, Crown icon) and `paidSlugs`/`isPaidTool`. Paid tools (the AI Chatbot Builder) are listed only under All Tools and Paid, so Utilities is back to 44; All Tools stays 122. `/tools?category=Paid` opens the filter (and llms.txt lists it).
- `components/AllToolsDirectory.tsx`: the paid card uses the existing directory card with the Pro teal border/icon and a "Pro" badge; the Paid view has one help line linking to /pricing. Styles appended to `app/design-system.css`.
- `components/Pricing.tsx`: for a Pro user the Pro card shows "✓ Upgraded" (not a link) instead of "Open Chatbot Builder".
- Browser check (production build): 15/15.

### Pro extras (same day, owner request: recommendations 1, 2, 3, 5, 6)
- 3-month plan: `lib/pro-plans.ts` (client-safe) defines `pro` = 1 month $3.99 and `pro-3m` = 3 months $9.99 (save 16%). The Pro card shows a 1 month / 3 months choice when both are on sale; the 3-month option appears only when `LEMONSQUEEZY_PRO3_VARIANT_ID` is set (or instant upgrade is on). `/api/plans` reports `proPlans`; checkout and instant upgrade take `{plan}`; the webhook maps the order's variant to its plan (`planForVariant`), stores `plan_id` and adds 1 or 3 months (`extendPro`/`shortenPro` take the months). Unknown variants are ignored. The popup names the plan ("Your 3-month Pro membership…", "$9.99 / 3 months").
- Saved settings (presets): Pro users get "Save as my default" / "Forget saved settings" in the Options panel of catalog tools (`CatalogWorkspace.tsx`). Stored in the new `tool_presets` table (one row per user and tool), API `app/api/presets/[slug]` (GET/PUT/DELETE, Pro + same origin, 60 saves/hour). `lib/presets.ts` keeps only that tool's own settings, checks select values and numbers, never stores passwords. Free and signed-out users see no change.
- Chat with PDF (`/chat-with-pdf`) and PDF Summarizer (`/pdf-summarizer`): new Pro tools in the PDF category and the Paid filter. pdf.js reads the PDF in the browser (100 MB, 500 pages); only text passages go to `app/api/ai-pdf/*` (embed, answer, summarize, status), which call the same self-hosted Ollama and store nothing. Answers come from the closest passages only and name their pages ("Source: p. 2"); if the PDF does not cover a question it says so. Summaries: Short or Detailed, written part by part then merged, copy or download as `<name>-summary.txt`. Scanned and password-protected PDFs get a clear message. Pure logic in `lib/ai-pdf.ts`, server helpers in `lib/ai-pdf-server.ts`.
- Chatbot from a website: "Add a website" in the Documents tab reads up to 5/10/20/50 pages of one site with the existing crawler (`crawlForSitemap` + `createSafeFetch`: robots.txt, same site only, private/local addresses refused, standard ports), turns each page into text (`lib/chatbot/web-text.ts`: drops scripts, navigation, headers, footers, forms) and adds it as one document (`file_type` `web`, "example.com (12 pages)"); passages start with the page title and URL. Code: `lib/chatbot/server/website.ts`, `app/api/chatbots/[id]/website` (Pro, 10/hour, 2 at once, 50 s budget). The crawler files are not modified.
- Chatbot extras: allowed websites (Publish tab, up to 10 hosts, `chatbots.allowed_sites`; the widget and its chat route answer 403 on other sites; empty = any site; `www.` and apex match) and CSV export in Analytics (chat history, unanswered questions; test chats excluded; cells quoted and formula-safe, UTF-8 BOM) via `app/api/chatbots/[id]/export`.
- Bigger Pro limits on heavy tools: only where the browser can do it safely. AI Upscaler and Photo Enhancer (`AiImageTool.tsx`): Pro 50 MB files and 2× the input size (upscale 4 MP at 2×, 2 MP at 4×; enhance 4 MP / 2 MP); Free unchanged. Video Compressor, MP4 to MP3 and audio to text are NOT raised: they decode or build the whole output in memory, so a higher limit would crash phones and many laptops.
- Dashboard: the Pro line no longer says "Unlimited tasks… no ads"; it lists what Pro really adds.
- Database (`sql/schema.sql`, created by `npm run db:init`): new `tool_presets`; `chatbots.allowed_sites VARCHAR(2000) NULL`; `chatbot_documents.file_type` adds `web`. If the branch's tables already exist on a server, run once: `ALTER TABLE chatbots ADD COLUMN allowed_sites VARCHAR(2000) NULL AFTER logo_data; ALTER TABLE chatbot_documents MODIFY file_type ENUM('pdf','docx','txt','web') NOT NULL;` (both applied locally).
- New env var: `LEMONSQUEEZY_PRO3_VARIANT_ID` (optional). No new packages.
- Shared files touched (additive): `lib/directory.ts` (paid slugs), `components/AllToolsDirectory.tsx`, `components/Pricing.tsx`, `components/billing/ProWelcome.tsx`, `app/dashboard/page.tsx`, `components/everyday-tools/AiImageTool.tsx` (Pro branch only), `components/tool-workspace/CatalogWorkspace.tsx` + `workspace.module.css`, `app/design-system.css`, `lib/new-tools/registry.ts`, `slugs.ts`, `content/index.ts`, `icons.ts`, `.env.example`.
- Tests: `tests/pro-extras.test.mjs` (6 tests: plans, presets, allowed sites, CSV, web text, PDF passages/summary parts). `npm test`: 269/272; the 3 failures are the existing online-timer FAQ and QR `scanScales` tests plus the "link scan is not quadratic" timing check, which passes on its own (0.3 s) and only timed out while the MI-GAN and spell-checker tests ran beside it. End-to-end on the production build with a mock AI: 3-month order/refund/popup, instant 3-month upgrade, presets save/load/forget, Free gates, AI image limits, website training (live editgoo.com, private address refused), allowed sites, CSV exports, Chat with PDF answers with pages and "could not find", summary download, Paid filter (3 tools), dashboard text: all passed (the first plans check hit a one-off local MySQL ECONNRESET and passed on recheck).

### Local AI model + going live (same day, owner request "complet karo")
- Ollama on this PC: `nomic-embed-text` (embeddings) and `qwen2.5:1.5b-instruct` (chat), both Apache-2.0, about 1.3 GB in total. Ollama starts at Windows login (Startup shortcut). `.env.local` (not committed) now has `OLLAMA_URL=http://127.0.0.1:11434`, `OLLAMA_CHAT_MODEL=qwen2.5:1.5b-instruct`, `OLLAMA_EMBED_MODEL=nomic-embed-text`. `.env.example` mentions the 1.5b model as the light option.
- Real AI check (production build, no mock, `real-ai-check.mjs` in the session scratchpad): chatbot TXT indexed in 4 s and answered "When does the store open?" (9 am to 6 pm), "Is shipping free?" (above 50 dollars) and refused an off-topic question with the not-found text; Chat with PDF answered the payment deadline and the client with their source pages; PDF Summarizer wrote a correct 5-point summary in 19 s. 16/16.
- Fix: in Chat with PDF the user's own question bubble had white text and no background (the class comes from the chatbot builder, where the bot's colour is set inline). It now uses the existing `--coral-dark` (white text contrast about 5:1).
- `lib/plan.ts`: if `pro_memberships` does not exist yet (code deployed before `npm run db:init`), everyone is Free instead of an error, so the header, pricing and dashboard keep working; other database errors still fail. Test added to `tests/pro-extras.test.mjs`.
- Going live (owner steps, nothing done yet):
  1. Commit this branch and put it on `main` (only on the owner's request).
  2. Live database: `npm run db:init` or import `sql/schema.sql` in phpMyAdmin. Safe to re-run: compared with `main`, the six existing tables and the plans seed are unchanged; it only adds `payments`, `pro_memberships`, `tool_presets` and the chatbot tables.
  3. hPanel environment: the `LEMONSQUEEZY_*` values (incl. `LEMONSQUEEZY_PRO3_VARIANT_ID`), webhook `https://www.editgoo.com/api/billing/webhook` for `order_created` and `order_refunded`; leave `PRO_INSTANT_UPGRADE` unset (true would give Pro free to anyone).
  4. AI on live: Hostinger web hosting cannot run Ollama. It needs a server with Ollama (for example a VPS, a paid service for the owner to choose) behind HTTPS with a token, then `OLLAMA_URL`, `OLLAMA_API_TOKEN`, `OLLAMA_CHAT_MODEL` in hPanel. Until then the Chatbot Builder, Chat with PDF and PDF Summarizer say the AI is not configured; everything else works.

### Chatbot "Add a website": pages found automatically, read in the background (same day, owner request)
- The owner saw "the time limit was reached, so some pages may be missing" (13, then 22 of 50 pages of joro.pk) and two copies of the same site, and asked that Editgoo find the pages itself instead of asking for a number.
- The Pages dropdown is gone. `POST /api/chatbots/[id]/website` takes only `{url}`, checks it (private networks refused) and answers 202 at once; `lib/chatbot/server/website.ts` reads the site in the background (2 websites at a time per server, 3 per account, 15 minutes at most, up to 200 pages) with the existing crawler, whose injected fetch now turns each HTML page into text as it is downloaded, so every page is fetched once (the crawler files are unchanged). The documents list shows "Reading…" and "Reading the website: N pages checked so far…", then the AI index is built as before.
- Adding the same website again (with or without www.) replaces the earlier copy once the new one is Ready; the same site cannot be read twice at once (409). Deleting a website while it is read stops the reading. A website interrupted by a server restart, or whose pages were never stored, says "Add it again" and has no Retry button.
- Pure helpers in `lib/chatbot/website-pages.ts` (limits, names, notes), tested in `tests/pro-extras.test.mjs`. `enqueue` in `lib/chatbot/server/documents.ts` now returns a promise (backward compatible). Page content text: "up to 200 pages … found automatically".
- Check on the production build with the real local AI: joro.pk accepted in 0.1 s, 71 pages checked in about 20 s, 48 pages with text kept (90 passages), Ready in 54 s, no time-limit note, the real model answered from the site; example.com twice left one copy; same site twice at once refused; deleting while reading works. 18/18.

### Presentation Generator (2026-12-09 to 12-11, owner request)
- New tool `/presentation-generator` (PowerPoint category), separate from the existing Presentation Maker. Per the owner's choice, the Presentation Maker's page, URL and SEO are unchanged.
- What it does: the user enters a topic (with an optional description, category, 5–20 slides, tone and audience) and picks a template. "Smart Generate" builds the deck in the browser. The user can edit it, present it, and export it as PPTX or PDF.
- Honest wording: the content comes from rule-based templates, not an AI model, and nothing in the UI, metadata or SEO text says AI.
  - The button is "Smart Generate".
  - The form shows "Content is generated from smart templates. Edit anything to make it yours."
  - An FAQ answers "Does the Presentation Generator use AI?" with No.
  - Generating makes no network calls.
- Engine (`lib/new-tools/presentation-generator/`):
  - `generator.ts`:
    - Picks key phrases from the description, RAKE-style.
    - Scales a category outline to the slide count: title, intro, content and conclusion always; a closing slide from 8 slides; an agenda from 10; section headers from 14.
    - 3–5 bullets per slide, with no repeats.
    - Speaker notes of 2–4 sentences.
    - A seeded RNG: the same input gives the same deck, and Regenerate gives another.
    - "[Add your data here]" instead of any number, fact or quote.
  - `banks.ts`: the wording per category and tone.
  - `templates.ts`: 10 templates with 4 fonts.
  - `layout.ts`: text fitting with real font metrics, shared by the preview, the PPTX and the PDF.
  - `deck.ts`: edits, history, limits and the autosave checks.
  - `export-pptx.ts`, `export-pdf.ts`, `ttf.ts`: the exports and the font fix below.
- Editor (`components/new-tools/presentation-generator/`):
  - Thumbnails: drag to reorder on desktop; on phones, a scrolling strip with up/down buttons.
  - Inline editing on the slide: Enter adds a point, and Backspace at the start joins it with the one before.
  - Add a slide with a layout, duplicate, delete with an Undo toast, change the layout.
  - Switching the theme keeps all text.
  - Speaker notes, collapsed on phones.
  - Arrow keys move between slides; Ctrl+Z/Y undo and redo (Pro).
  - Slideshow: full screen, with arrows, Space and swipe; Esc ends it.
  - Autosave in localStorage.
- Free vs Pro uses the existing `useSession`/`isPaid`:

  | | Free | Pro |
  |---|---|---|
  | Templates | Clean, Slate, Classic | all 10 |
  | Slides | up to 10 | up to 20 |
  | Smart Generate runs | 3 a day | unlimited |
  | Slide layouts | Title and bullets | all |
  | Undo/redo | no | yes |

  - There is no watermark.
  - Locked items show the Pro badge and open a dialog that links to /pricing.
  - The limits are kept in the browser (localStorage). There is no server work to protect.
- Exports:
  - PPTX (pptxgenjs):
    - 16:9, with editable text boxes in Arial, Calibri, Cambria or Georgia.
    - Native bullets, the template's shapes and the speaker notes.
    - The theme fonts are the template's fonts.
    - The file is named after the topic.
  - PDF (pdf-lib + @pdf-lib/fontkit):
    - One 960×540 pt page per slide.
    - Real, selectable text in the metric-compatible bundled fonts: Liberation Sans, Carlito, Caladea and Gelasio.
    - Lines break exactly as in the preview.
- Bug found while testing: pdf-lib's font subsetter (@pdf-lib/fontkit 1.1.1) corrupted most glyphs of Carlito, so letters were blank in the PDF.
  - Cause: Carlito uses the long `loca` table and has odd-length glyph records, and the subsetter writes the short table without padding.
  - Fix: `ttf.ts` `padGlyphRecords` pads the records before embedding. It is unit-tested for all 8 fonts.
  - The existing Resume Builder embeds Carlito the same way and is probably affected. It was not changed (existing tool) and was reported to the owner.
- Shared files (additions only):
  - `lib/new-tools/registry.ts`
  - `lib/new-tools/slugs.ts`
  - `lib/new-tools/content/index.ts`, plus the new `content/presentation-generator.ts`
  - `components/new-tools/icons.ts`
  - The new page is `app/presentation-generator/page.tsx`.
- Paid filter (owner request, 2026-12-11): the tool was added to `paidSlugs` in `lib/directory.ts`.
  - All Tools: the card now has the teal Pro look, like the other paid tools.
  - Paid: 4 tools instead of 3.
  - Office: no longer lists it (19 tools instead of 20), as with the other paid tools.
  - Free users can still use it, so its card text (`registry.ts`) now ends with "Free to start; Pro unlocks all templates and 20 slides."
- No new packages. It uses pptxgenjs 3.12.0, pdf-lib 1.17.1, @pdf-lib/fontkit 1.1.1 and lucide-react (all MIT, already installed). The fonts (Liberation Sans, Carlito, Caladea, Gelasio) are SIL OFL 1.1 and were already in the repo with their licence files in `public/licenses/`.
- No database, auth or payment changes.
- Non-Latin text in the PDF: the bundled fonts cover Latin script (Liberation Sans and Carlito also cover Cyrillic and Greek). pdf-lib draws other letters, such as Urdu or Chinese, as empty boxes without any error. The export therefore lists those characters after the download and points to the PPTX, which keeps them (checked in PowerPoint with an Urdu title).
- Tests:
  - Unit, `tests/presentation-generator.test.mjs`, 12/12:
    - the engine for 5 categories × 5, 12 and 20 slides × 3 tones;
    - templates and contrast, fitting, edits, history, limits, autosave checks;
    - the honest wording;
    - the glyphs of the PDF fonts.
  - Browser, `tests/browser/presentation-generator.spec.ts`, on the production build: 14/14 on desktop Chrome and Pixel 7 (4 desktop-only tests are skipped on the phone). It covers:
    - the form checks and Free/Pro gating (templates, 11+ slides, the 4th run, layouts, undo);
    - every edit, the arrow keys, drag and drop, the theme switch, autosave after a reload;
    - the slideshow and both downloads;
    - all 10 templates with 20 slides as Pro;
    - 5 categories × 5/12/20 slides with no overflow on any slide;
    - no horizontal scroll at 375, 768 and 1366 px.
  - PowerPoint 2016 (COM) opened 13 exported decks covering all 10 templates. All are 16:9 (960×540 pt), with the right slide counts, notes on every generated slide, only the template's fonts and no text outside its box. Line breaks are identical to the preview in 430/430 text boxes.
  - PDFs:
    - the right page count, 960×540 pt pages and selectable text on every page;
    - intact font subsets;
    - rendered with pdf.js and compared side by side with the preview and with PowerPoint's own image export.
  - 150,000 generated slides (10 templates × 5 categories × 3 tones × 5–20 slides × 5 topics) were fitted with the real font files: 0 overflow.
  - `npm test`: 284/286. The 2 failures are the existing online-timer FAQ and QR `scanScales` tests.
  - `npm run lint`, `tsc --noEmit` and `npm run build` pass. The route is 39.9 kB, 148 kB first load.
- Limitations:
  - The Free limits (3 runs a day, 10 slides, 3 templates) live in the browser, so clearing site data resets them.
  - The PDF shows only Latin, Cyrillic and Greek letters (see above). PPTX text is not set right-to-left.
  - The content is generic outline text from templates. It never invents facts; the user adds the real data where "[Add your data here]" appears.
