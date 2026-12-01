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
