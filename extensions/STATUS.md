# Editgoo Chrome extensions – status

Last updated: 2026-12-20. All 50 folders and `all-in-one` are in this directory. The numbers below come from real runs of
`node scripts/validate.mjs` and `node scripts/test-all.mjs` (results in `_shared/tests/results.json`).

## Release 1.1.0: free with an Editgoo account (2026-12-20)
- Every extension and All-in-One now checks the Editgoo account (`_shared/ui/account.js`). They are free. Nothing is published in the Chrome Web Store yet.
- The 51 ZIP packages in `dist/` were unzipped and tested in Chromium (headless):
  - **Account check, 51 of 51 passed:** locked when signed out, locked until activated, opens the activation page, works after activation, keeps working when Editgoo cannot be reached, locks again after sign-out, page scripts and network rules are removed and restored, sends nothing except its name, whether it is in use and the sign-in cookie.
  - **Main function, 51 of 51 passed:** each extension did its main job once. 02, 16, 19, 27, 35 and 50 were also checked after sign-out.
  - All-in-One was tested with a real sign-in on the website's production build.
- Not tested: Chrome's own permission dialogs (the tests grant site access up front), clicks on Chrome's native menus (their handlers are called), 09 with real captured tab audio, 42 with a real voice (the text given to the speech engine is checked), 27 and 50 on the real YouTube and WhatsApp websites.
- Pages that were already open when you sign out can keep their changes until you reload them.

The sections below describe version 1.0.0.

**Summary:** 50 complete, 0 partial, 0 skipped.

**Final test run (2026-12-12):** the full suite with 2 browsers in parallel passed 48 of 50 test files. 04 and 05 failed on test timing (a list re-rendered before a click; a key was typed before a text box had focus). The tests were fixed to wait properly, and 04 and 05 then passed 3 out of 3 runs. Earlier, 09 and 27 had the same kind of timing failure under load; their tests were fixed the same way (27: 5/5 runs). 42 has 1 skipped check: headless Chrome has no speech voices.

## How the testing was done
- **Validator** (`scripts/validate.mjs`): manifest (MV3, exact store name, ≤ 75 characters, short name starting with "Editgoo "), icons, every referenced file, no inline or remote scripts, JavaScript syntax, README sections, licence files for bundled libraries.
- **Browser tests** (`_shared/tests/NN-*.test.mjs`): each extension is loaded unpacked into real Chrome (headless, with puppeteer-core from `_shared/tools`) and its popup and pages are driven against local test pages from `_shared/tests/pages`.
- **Not verified in any extension** (cannot be automated here): Chrome's real permission prompt dialogs (the tests grant access up front), clicks on native right-click menus and notifications, real keyboard shortcut presses (the code they call is tested), alarms firing at their real time (the alarm handlers are called directly), and listening to audio output.
- Extensions 27 and 50 were tested on local look-alike pages, not on the real sites.

## Overview

| # | Store name (manifest name) | Folder | Status | Validator | Browser tests |
|---|---|---|---|---|---|
| 01 | Full Page Screenshot – Screen Capture & Editor | `01-full-page-screenshot/` | Complete | OK | 1/1 pass |
| 02 | Ad Blocker – Block Ads, Pop-ups & Trackers | `02-ad-blocker/` | Complete | OK | 2/2 pass |
| 03 | Dark Mode – Dark Theme for Every Website | `03-dark-mode/` | Complete | OK | 2/2 pass |
| 04 | Tab Manager – Organize, Group & Save Tabs | `04-tab-manager/` | Complete | OK | 2/2 pass |
| 05 | PDF Editor – Edit, Sign & Merge PDF Files | `05-pdf-editor/` | Complete | OK | 3/3 pass |
| 06 | Quick Notes – Notepad in Your Browser | `06-quick-notes/` | Complete | OK | 2/2 pass |
| 07 | Password Generator – Strong & Secure Passwords | `07-password-generator/` | Complete | OK | 1/1 pass |
| 08 | Color Picker – Eyedropper & Color Palette | `08-color-picker/` | Complete | OK | 1/1 pass |
| 09 | Volume Booster – Increase Sound up to 600% | `09-volume-booster/` | Complete (partly verified) | OK | 3/3 pass |
| 10 | Case Converter – Uppercase, Lowercase & Title Case | `10-case-converter/` | Complete | OK | 7/7 pass |
| 11 | Link Extractor – Grab All Links from a Page | `11-link-extractor/` | Complete | OK | 3/3 pass |
| 12 | QR Code Generator – Create QR for Any Page | `12-qr-code-generator/` | Complete | OK | 1/1 pass |
| 13 | Web Highlighter – Highlight Text & Save Notes | `13-web-highlighter/` | Complete | OK | 2/2 pass |
| 14 | Multi Search – Search Many Sites at Once | `14-multi-search/` | Complete | OK | 2/2 pass |
| 15 | Smooth Scroll & Auto Scroll | `15-smooth-scroll/` | Complete | OK | 2/2 pass |
| 16 | Website Blocker & Focus Timer – Pomodoro | `16-website-blocker/` | Complete | OK | 3/3 pass |
| 17 | Clean Print – Print Web Pages Without Ads | `17-clean-print/` | Complete | OK | 1/1 pass |
| 18 | Download Organizer – Auto Sort Downloads | `18-download-organizer/` | Complete | OK | 1/1 pass |
| 19 | Snooze Tabs – Reopen Tabs Later | `19-snooze-tabs/` | Complete | OK | 2/2 pass |
| 20 | Calculator – Scientific & Unit Converter | `20-calculator/` | Complete | OK | 1/1 pass |
| 21 | Unit Price Calculator – Compare Prices per Unit | `21-unit-price-calculator/` | Complete | OK | 2/2 pass |
| 22 | Website Time Tracker – Screen Time & Limits | `22-website-time-tracker/` | Complete | OK | 4/4 pass |
| 23 | Flashcards – Study with Spaced Repetition | `23-flashcards/` | Complete | OK | 3/3 pass |
| 24 | Text Compare – Find Differences Between Texts | `24-text-compare/` | Complete | OK | 5/5 pass |
| 25 | Split Screen – View Two Tabs Side by Side | `25-split-screen/` | Complete | OK | 1/1 pass |
| 26 | Keyword Blocker – Hide Posts & News by Word | `26-keyword-blocker/` | Complete | OK | 2/2 pass |
| 27 | Video Speed, Loop & Hide Shorts for YouTube | `27-video-tools-youtube/` | Complete | OK | 1/1 pass |
| 28 | Broken Link Checker – Find Dead Links | `28-broken-link-checker/` | Complete | OK | 3/3 pass |
| 29 | SEO Meta Tags Viewer – Title, Headings & Schema | `29-seo-meta-viewer/` | Complete | OK | 3/3 pass |
| 30 | Tab Muter – Mute Tabs & Control Sound | `30-tab-muter/` | Complete | OK | 2/2 pass |
| 31 | Sticky Notes – Add Notes on Any Web Page | `31-sticky-notes/` | Complete | OK | 2/2 pass |
| 32 | Image Resizer & Compressor – JPG, PNG, WebP | `32-image-resizer/` | Complete | OK | 2/2 pass |
| 33 | Video Trimmer – Cut & Trim Videos in Browser | `33-video-trimmer/` | Complete | OK | 2/2 pass |
| 34 | Show Password – Reveal Hidden Passwords | `34-show-password/` | Complete | OK | 2/2 pass |
| 35 | URL Redirector – Custom Redirect Rules | `35-url-redirector/` | Complete | OK | 2/2 pass |
| 36 | Duplicate Tab Closer – Remove Duplicate Tabs | `36-duplicate-tab-closer/` | Complete | OK | 2/2 pass |
| 37 | History Cleaner – Clear Browsing History | `37-history-cleaner/` | Complete | OK | 2/2 pass |
| 38 | Page Customizer – Font Size, Width & Spacing | `38-page-customizer/` | Complete | OK | 2/2 pass |
| 39 | Link Preview – See Links Before You Click | `39-link-preview/` | Complete | OK | 1/1 pass |
| 40 | Form Filler – Autofill Forms in One Click | `40-form-filler/` | Complete | OK | 2/2 pass |
| 41 | Reader Mode – Distraction-Free Reading | `41-reader-mode/` | Complete | OK | 2/2 pass |
| 42 | Text to Speech – Read Aloud Any Web Page | `42-text-to-speech/` | Complete | OK | 3/4 pass |
| 43 | Page Zoom & Image Hover Zoom | `43-page-zoom/` | Complete | OK | 3/3 pass |
| 44 | Website Change Monitor – Page Change Alerts | `44-website-change-monitor/` | Complete | OK | 4/4 pass |
| 45 | Price Tracker – Price Drop Alerts | `45-price-tracker/` | Complete | OK | 4/4 pass |
| 46 | Session Manager – Save & Restore Tabs | `46-session-manager/` | Complete | OK | 2/2 pass |
| 47 | Form Recovery – Autosave Typed Text | `47-form-recovery/` | Complete | OK | 3/3 pass |
| 48 | Cookie Manager & Tracker Blocker | `48-cookie-manager/` | Complete | OK | 2/2 pass |
| 49 | Image to Text – OCR Text Extractor | `49-image-to-text-ocr/` | Complete | OK | 1/1 pass |
| 50 | WhatsApp Privacy Shield – Blur Chats & Media | `50-whatsapp-privacy-shield/` | Complete | OK | 2/2 pass |

## Deviations from the original request
- **33 Video Trimmer** uses Mediabunny (MPL-2.0) instead of ffmpeg.wasm: the ffmpeg core is GPL-licensed, which is not commercial-safe for this project.
- **02 Ad Blocker / 48 Cookie Manager** use our own curated block lists (MIT) instead of EasyList / Peter Lowe's list (licence restrictions).
- **09 Volume Booster**: the limiter is a soft-clip curve instead of a compressor, so the percentage stays accurate.
- **25 Split Screen** reads the screen size from the popup instead of `chrome.system.display`.
- **27 and 50** keep the store names you specified, which contain other companies' trademarks ("YouTube", "WhatsApp"). Their READMEs say they are not affiliated. A name that *starts* with "WhatsApp" has a higher risk of store rejection; consider "Privacy Shield – Blur Chats & Media for WhatsApp".

## Details per extension

### 01. Full Page Screenshot – Screen Capture & Editor
- **Status:** Complete
- **Automated test** (`_shared/tests/01-full-page-screenshot.test.mjs`, 1/1 pass): 01 full page screenshot: capture modes, editor tools, exports
- **Limitations / not verified:** Not verified: pressing the shortcuts, high-DPI screens, `file://` pages, pages that scroll inside a box. Long pages are split into parts of 16,384 px (at most 3). Marks cannot be moved after drawing.

### 02. Ad Blocker – Block Ads, Pop-ups & Trackers
- **Status:** Complete
- **Automated test** (`_shared/tests/02-ad-blocker.test.mjs`, 2/2 pass): blocks listed ad/tracker requests, counts them, per-site allow, pause; optional "hide empty ad boxes" hides ad containers on granted sites
- **Limitations / not verified:** Uses our own curated domain list (MIT). EasyList and Peter Lowe's list were not used because of their licences, so fewer ads are blocked than in big blockers. Blocks by domain only: ads served from the site's own domain and pop-ups opened by page scripts are not blocked.

### 03. Dark Mode – Dark Theme for Every Website
- **Status:** Complete
- **Automated test** (`_shared/tests/03-dark-mode.test.mjs`, 2/2 pass): popup turns dark mode on and off for the site, sliders update it, choice is saved; automatic dark mode on all websites: new pages open dark, exceptions and already-dark pages stay as they are
- **Limitations / not verified:** Colour-filter dark mode: some brand colours and charts look different from a hand-made dark theme. Embedded frames keep their colours.

### 04. Tab Manager – Organize, Group & Save Tabs
- **Status:** Complete
- **Automated test** (`_shared/tests/04-tab-manager.test.mjs`, 2/2 pass): core helpers; list, search, group, close by site, save and restore
- **Limitations / not verified:** Restored tabs load fresh (no scroll or form state). Not verified in the browser test: move to new window, restoring tab groups from the UI.

### 05. PDF Editor – Edit, Sign & Merge PDF Files
- **Status:** Complete
- **Automated test** (`_shared/tests/05-pdf-editor.test.mjs`, 3/3 pass): setup: generated test PDFs; edit, organise, merge and save a PDF; popup: \
- **Limitations / not verified:** Adds text, highlights, drawings and signatures on top of pages; existing PDF text cannot be edited. Added text uses Helvetica, so letters outside Western European ones are saved as "?". Bookmarks, form fields and internal links do not carry over. "Open this tab's PDF" does not work for `file://` PDFs or files over 60 MB; files over 250 MB are refused. Not verified: drag-and-drop from the desktop, typed signature, resize handle.

### 06. Quick Notes – Notepad in Your Browser
- **Status:** Complete
- **Automated test** (`_shared/tests/06-quick-notes.test.mjs`, 2/2 pass): core: titles, tags, search, sort and export formats; popup: create, tag, pin, search, delete + undo, export, reopen, context menu
- **Limitations / not verified:** Notes stay in this Chrome profile only (not synced). Markdown is stored but not rendered.

### 07. Password Generator – Strong & Secure Passwords
- **Status:** Complete
- **Automated test** (`_shared/tests/07-password-generator.test.mjs`, 1/1 pass): 07 password generator: options, 500 generations, strength, copy, settings persist without passwords
- **Limitations / not verified:** Passwords are never stored or filled into pages. No word-list (passphrase) mode.

### 08. Color Picker – Eyedropper & Color Palette
- **Status:** Complete
- **Automated test** (`_shared/tests/08-color-picker.test.mjs`, 1/1 pass): 08 color picker: conversions, palette, eyedropper bar, history
- **Limitations / not verified:** Chrome's eyedropper must be started by a click on the page, so the popup closes first. The page palette reads CSS colours only.

### 09. Volume Booster – Increase Sound up to 600%
- **Status:** Complete (partly verified)
- **Automated test** (`_shared/tests/09-volume-booster.test.mjs`, 3/3 pass): gain chain multiplies by up to 6.0 and the soft limiter keeps peaks under 1.0; live AudioContext: AnalyserNodes measure output = 6 x input at 600% (the meters the popup uses); popup boosts the playing tab through tab capture, limiter, mute, reset, closing the tab
- **Limitations / not verified:** The 0–600% gain is applied: Web Audio tests measured exactly 6.0× output at 600%. Sound only gets 6× louder if the source is quiet; loud audio is limited. Not verified: the level of real captured tab audio (headless Chrome captures silence), DRM sites, several boosted tabs at once.

### 10. Case Converter – Uppercase, Lowercase & Title Case
- **Status:** Complete
- **Automated test** (`_shared/tests/10-case-converter.test.mjs`, 7/7 pass): UPPERCASE and lowercase (accents converted, Urdu untouched); Title Case with small-word rules; Sentence case per sentence and line; camelCase, snake_case and kebab-case; counts and unknown case; popup buttons, counts, undo, copy and page selection; context-menu handler: textarea, contenteditable and page text
- **Limitations / not verified:** Rich-text editors receive plain text. Canvas editors such as Google Docs are not supported. Password fields are never changed.

### 11. Link Extractor – Grab All Links from a Page
- **Status:** Complete
- **Automated test** (`_shared/tests/11-link-extractor.test.mjs`, 3/3 pass): link helpers: classification, base domain, dedupe, CSV rows; popup extracts, filters, searches and exports the links of /article.html; popup explains that chrome:// pages cannot be read
- **Limitations / not verified:** Reads links present when the popup opens; frames from other sites are skipped.

### 12. QR Code Generator – Create QR for Any Page
- **Status:** Complete
- **Automated test** (`_shared/tests/12-qr-code-generator.test.mjs`, 1/1 pass): 12 QR code generator: payloads, rendering, downloads, logo, context menu
- **Limitations / not verified:** A QR code holds about 2,900 bytes at most.

### 13. Web Highlighter – Highlight Text & Save Notes
- **Status:** Complete
- **Automated test** (`_shared/tests/13-web-highlighter.test.mjs`, 2/2 pass): without site access: highlight, colour, note; restored when the popup opens; delete; export; with site access: automatic restore, missing text, menu and shortcut handlers, palette setting, SPA
- **Limitations / not verified:** Highlights are found again by their text, so changed pages can show "not found". No highlighting inside form fields, iframes or shadow DOM. Without site access, saved highlights appear only after clicking the icon.

### 14. Multi Search – Search Many Sites at Once
- **Status:** Complete
- **Automated test** (`_shared/tests/14-multi-search.test.mjs`, 2/2 pass): core: URL encoding, template validation, group prefix, restore defaults; popup: custom sites CRUD, group, confirm limit, search opens encoded tabs; menu + omnibox handlers
- **Limitations / not verified:** Not verified: "new window" mode and the address-bar dropdown UI (handlers tested).

### 15. Smooth Scroll & Auto Scroll
- **Status:** Complete
- **Automated test** (`_shared/tests/15-smooth-scroll.test.mjs`, 2/2 pass): smooth wheel scrolls incrementally, uses the step size, targets inner boxes and respects per-site off; auto scroll from the popup, floating control, end of page, command handler and saved settings
- **Limitations / not verified:** Smooth scrolling is for mouse wheels; touchpads keep Chrome's own scrolling. Reduced-motion setting is respected.

### 16. Website Blocker & Focus Timer – Pomodoro
- **Status:** Complete
- **Automated test** (`_shared/tests/16-website-blocker.test.mjs`, 3/3 pass): block the current site, block page, schedule window, remove; Pomodoro: focus blocks, alarm advances to a break, badge, end session from the block page; without site access: the site is marked "Needs access" and is not blocked
- **Limitations / not verified:** A site is blocked only after site access is granted; open pages are blocked at their next load. Not verified: notifications appearing on screen and real alarm timing (alarm handler called directly).

### 17. Clean Print – Print Web Pages Without Ads
- **Status:** Complete
- **Automated test** (`_shared/tests/17-clean-print.test.mjs`, 1/1 pass): auto clean, click to delete, undo, images, text size, print and exit
- **Limitations / not verified:** Cleaning uses heuristics (Undo / click-to-delete available). PDF is made by Chrome's own "Save as PDF".

### 18. Download Organizer – Auto Sort Downloads
- **Status:** Complete
- **Automated test** (`_shared/tests/18-download-organizer.test.mjs`, 1/1 pass): sorting by type, rename rules from the options UI, tester, popup list and actions
- **Limitations / not verified:** Can sort only inside the default download folder; Chrome's "Ask where to save" changes how it works.

### 19. Snooze Tabs – Reopen Tabs Later
- **Status:** Complete
- **Automated test** (`_shared/tests/19-snooze-tabs.test.mjs`, 2/2 pass): preset times; snooze from the popup, wake by alarm, list edit/delete/reopen, menu, overdue on startup
- **Limitations / not verified:** Not verified: a real alarm firing at the set time and notification clicks (handlers called directly).

### 20. Calculator – Scientific & Unit Converter
- **Status:** Complete
- **Automated test** (`_shared/tests/20-calculator.test.mjs`, 1/1 pass): 20 calculator: engine, percent, units, keypad + keyboard, memory, history persists
- **Limitations / not verified:** Real numbers only (no complex numbers, matrices or graphs).

### 21. Unit Price Calculator – Compare Prices per Unit
- **Status:** Complete
- **Automated test** (`_shared/tests/21-unit-price-calculator.test.mjs`, 2/2 pass): parser: prices and quantities in many formats; adds products from a list page and a product page, computes unit prices and the best value
- **Limitations / not verified:** Prices and sizes come from page data or visible text; manual entry and edit are available when detection fails.

### 22. Website Time Tracker – Screen Time & Limits
- **Status:** Complete
- **Automated test** (`_shared/tests/22-website-time-tracker.test.mjs`, 4/4 pass): time utils: midnight split, sites, limits usage, pruning, formatting; tracker handlers with fake clocks: sessions, site switch, midnight split, gap cap; limit reached: navigation goes to limit.html, notification, change limit and continue; popup: today list, 7-day chart, limits list and CSV export
- **Limitations / not verified:** Real window focus and idle detection were tested with a fake clock only.

### 23. Flashcards – Study with Spaced Repetition
- **Status:** Complete
- **Automated test** (`_shared/tests/23-flashcards.test.mjs`, 3/3 pass): SM-2 scheduling; CSV round trip and selection split; popup, context menu, CSV import/export on the manage page, study session
- **Limitations / not verified:** Not verified: deck rename and delete from the UI.

### 24. Text Compare – Find Differences Between Texts
- **Status:** Complete
- **Automated test** (`_shared/tests/24-text-compare.test.mjs`, 5/5 pass): line, word and character counts for known pairs; ignore case and ignore whitespace; unified diff text and line rows; full page: modes, views, ignore options, swap, copy and clear; popup quick mode and continue in the full page
- **Limitations / not verified:** Very large or completely different texts can take long; the tool then suggests line mode or smaller parts.

### 25. Split Screen – View Two Tabs Side by Side
- **Status:** Complete
- **Automated test** (`_shared/tests/25-split-screen.test.mjs`, 1/1 pass): split, ratio, swap and restore
- **Limitations / not verified:** Uses the screen size seen by the popup (chrome.system.display crashed in headless Chrome). Not verified: several monitors. Chrome keeps windows at least ~500 px wide.

### 26. Keyword Blocker – Hide Posts & News by Word
- **Status:** Complete
- **Automated test** (`_shared/tests/26-keyword-blocker.test.mjs`, 2/2 pass): hides posts with keywords, blur mode, dynamic posts, badge and disable; runs automatically on page load when access is granted
- **Limitations / not verified:** Matches visible text of posts; very unusual page layouts may need the "hide" mode adjusted.

### 27. Video Speed, Loop & Hide Shorts for YouTube
- **Status:** Complete
- **Automated test** (`_shared/tests/27-video-tools-youtube.test.mjs`, 1/1 pass): speed, loop, hide toggles, cinema mode, frame screenshot and keys on a YouTube-like page
- **Limitations / not verified:** No video downloading (only a PNG of the current frame). Tested on a YouTube-like test page only, not on real YouTube, so a YouTube redesign may need selector updates. Not affiliated with YouTube or Google.

### 28. Broken Link Checker – Find Dead Links
- **Status:** Complete
- **Automated test** (`_shared/tests/28-broken-link-checker.test.mjs`, 3/3 pass): check helpers: skip rules, dedupe and result classification; report with access to all sites: 404/500 broken, redirect with final URL, OK, unreachable host, CSV; report without host access: statuses hidden but unreachable hosts still found; access notice shown
- **Limitations / not verified:** Without site access it can only tell "reachable" from "network error" (shown clearly).

### 29. SEO Meta Tags Viewer – Title, Headings & Schema
- **Status:** Complete
- **Automated test** (`_shared/tests/29-seo-meta-viewer.test.mjs`, 3/3 pass): seo helpers: lengths, canonical, robots, headings, schema types, CSV rows; popup shows exact SEO values for /article.html; popup flags problems on an edge-case page
- **Limitations / not verified:** Reads the page as loaded in the tab.

### 30. Tab Muter – Mute Tabs & Control Sound
- **Status:** Complete
- **Automated test** (`_shared/tests/30-tab-muter.test.mjs`, 2/2 pass): site helpers; popup mutes tabs, mute all except current, commands and auto-mute
- **Limitations / not verified:** Not verified: the "Playing" status and badge (headless Chrome never reports audible tabs) and real shortcut key presses.

### 31. Sticky Notes – Add Notes on Any Web Page
- **Status:** Complete
- **Automated test** (`_shared/tests/31-sticky-notes.test.mjs`, 2/2 pass): without site access: add, drag, resize, colour, minimise; restored when the popup opens; delete; export; with site access: notes appear automatically; SPA address changes; popup shows the switch state
- **Limitations / not verified:** Without site access, notes appear only after clicking the icon.

### 32. Image Resizer & Compressor – JPG, PNG, WebP
- **Status:** Complete
- **Automated test** (`_shared/tests/32-image-resizer.test.mjs`, 2/2 pass): 32 image resizer: resize, convert, target size, batch ZIP, right-click image; 32 image resizer: right-click on a site without access asks for it; data: images work
- **Limitations / not verified:** Animated GIF/WebP are saved as the first frame. Longest side up to 16,384 px.

### 33. Video Trimmer – Cut & Trim Videos in Browser
- **Status:** Complete
- **Automated test** (`_shared/tests/33-video-trimmer.test.mjs`, 2/2 pass): time helpers; trim a WebM and an MP4 in Chrome
- **Limitations / not verified:** Uses Mediabunny (MPL-2.0), not ffmpeg.wasm (GPL core). Reads MP4, MOV, WebM, MKV and TS. Fast mode cuts at the key frame at or before the start; Exact mode re-encodes and depends on the codecs Chrome can encode on that computer. The whole clip is built in memory. Subtitles and chapters are not kept. Verified: WebM fast/exact and MP4 fast trims read back at the right length.

### 34. Show Password – Reveal Hidden Passwords
- **Status:** Complete
- **Automated test** (`_shared/tests/34-show-password.test.mjs`, 2/2 pass): popup toggles all password fields, eye button toggles one, auto-hide on submit, no values stored; same-origin frames are handled with activeTab; always-on site access adds eye buttons automatically
- **Limitations / not verified:** Password values are never stored.

### 35. URL Redirector – Custom Redirect Rules
- **Status:** Complete
- **Automated test** (`_shared/tests/35-url-redirector.test.mjs`, 2/2 pass): redirect rules: save, redirect, validation (regex, RE2, loop, duplicate), disable, domain rule, tester; access to the target site only: typed navigation and link clicks from another site
- **Limitations / not verified:** A redirect needs access to the site being redirected. Regular expressions must pass Chrome's RE2 check.

### 36. Duplicate Tab Closer – Remove Duplicate Tabs
- **Status:** Complete
- **Automated test** (`_shared/tests/36-duplicate-tab-closer.test.mjs`, 2/2 pass): URL normalisation and grouping rules; popup groups duplicates, closes selected, keeps one per URL, badge and prevention work
- **Limitations / not verified:** Not verified: the notification permission prompt.

### 37. History Cleaner – Clear Browsing History
- **Status:** Complete
- **Automated test** (`_shared/tests/37-history-cleaner.test.mjs`, 2/2 pass): without access the popup asks for the history permission; delete by site, keep list, time range, search + delete selected, scheduled cleanup
- **Limitations / not verified:** With a keep list, range deletes are slower (done page by page).

### 38. Page Customizer – Font Size, Width & Spacing
- **Status:** Complete
- **Automated test** (`_shared/tests/38-page-customizer.test.mjs`, 2/2 pass): popup previews live, saves per site, re-applies on open and resets; with automatic apply granted, saved settings apply on page load without the popup
- **Limitations / not verified:** Settings are per site; automatic apply needs site access.

### 39. Link Preview – See Links Before You Click
- **Status:** Complete
- **Automated test** (`_shared/tests/39-link-preview.test.mjs`, 1/1 pass): hover cards, skipped links, Esc, Shift mode, no cookies sent, popup and site off
- **Limitations / not verified:** No cookies or referrer are sent (verified). The linked site still sees a request from the user's IP on hover. Login-only and JavaScript-only pages show little.

### 40. Form Filler – Autofill Forms in One Click
- **Status:** Complete
- **Automated test** (`_shared/tests/40-form-filler.test.mjs`, 2/2 pass): core: sensitive words, values and profile validation; popup: profile CRUD, fill /form.html, sensitive fields untouched, never submits; handlers
- **Limitations / not verified:** Never fills passwords, card, IBAN, SSN or OTP fields and never submits (verified). Not verified: fields inside shadow DOM.

### 41. Reader Mode – Distraction-Free Reading
- **Status:** Complete
- **Automated test** (`_shared/tests/41-reader-mode.test.mjs`, 2/2 pass): reading view: article only, reading time, themes, fonts, size, Esc and saved preferences; unsafe markup is stripped, pages without an article get a message
- **Limitations / not verified:** Pages that are not articles show a message; text loaded later or behind a login is not included.

### 42. Text to Speech – Read Aloud Any Web Page
- **Status:** Complete
- **Automated test** (`_shared/tests/42-text-to-speech.test.mjs`, 3/4 pass): chunker splits sentences, long sentences and other scripts; read page: queue order, highlight moves, controls, settings, selection and context menu; context menu "Read aloud" handler and text fallback; Chrome's real speech engine (probe)
- **Limitations / not verified:** Voices depend on the operating system; online voices may send the text to the voice provider. Headless Chrome has no voices, so the real-engine check skipped itself. The test used Chrome's engine and a recorded stand-in; audio itself was not listened to.

### 43. Page Zoom & Image Hover Zoom
- **Status:** Complete
- **Automated test** (`_shared/tests/43-page-zoom.test.mjs`, 3/3 pass): zoom helpers; per-site zoom, default zoom, commands and hover zoom on the current tab; image hover zoom runs by itself when access to all sites is granted
- **Limitations / not verified:** Not verified: real shortcut key presses.

### 44. Website Change Monitor – Page Change Alerts
- **Status:** Complete
- **Automated test** (`_shared/tests/44-website-change-monitor.test.mjs`, 4/4 pass): monitor helpers: whitespace, hash, history cap; watch a page: change detected, notification and badge, diff viewer shows one → two; section watch: picked with the picker, ignores changes outside it; missing section and HTTP errors are reported; without site access a watch is saved but not fetched, and the popup offers Allow
- **Limitations / not verified:** Checks omit cookies by default (checked by reading the code, not by header capture). Content built by JavaScript is not seen. Checks run only while Chrome is open.

### 45. Price Tracker – Price Drop Alerts
- **Status:** Complete
- **Automated test** (`_shared/tests/45-price-tracker.test.mjs`, 4/4 pass): price helpers: history, drop and target detection, change %; track a product, scheduled check records the new price and notifies; unreadable pages are flagged; pick the price on a page without structured data, then track and check it; without access to the site, checks report "no access" and offer an Allow button
- **Limitations / not verified:** JavaScript-rendered prices and sites with bot protection can fail; they show "Couldn't read the price" instead of a wrong number.

### 46. Session Manager – Save & Restore Tabs
- **Status:** Complete
- **Automated test** (`_shared/tests/46-session-manager.test.mjs`, 2/2 pass): import validation and export helpers; save, rename, export/import, restore with groups, auto-save, previous session, lazy restore
- **Limitations / not verified:** Not verified: a real browser restart or crash (startup handler called directly).

### 47. Form Recovery – Autosave Typed Text
- **Status:** Complete
- **Automated test** (`_shared/tests/47-form-recovery.test.mjs`, 3/3 pass): autosave with site access: only ordinary fields; no auto-fill; Restore on click; delete; per-site off; pruning; fields outside forms: data-private, autocomplete=off (setting), SSN/PIN/secret names, read-only; without site access: nothing is saved; Restore via the popup (activeTab) refuses sensitive fields
- **Limitations / not verified:** Never saves password, OTP, card, IBAN or SSN fields, forms that contain them, or contenteditable areas (verified by inspecting the stored data). A sensitive field with a neutral name in an ordinary form cannot be recognised. No iframes or shadow DOM.

### 48. Cookie Manager & Tracker Blocker
- **Status:** Complete
- **Automated test** (`_shared/tests/48-cookie-manager.test.mjs`, 2/2 pass): lists and deletes cookies, blocks trackers, per-site allow, keep list, auto-clean after consent; without permissions: asks before listing cookies, never auto-cleans
- **Limitations / not verified:** Own curated tracker list (162 rules). Cookie access is asked per site; auto-clean is off by default and needs consent. Partitioned (CHIPS) cookies are not listed. Not verified: the real start-up trigger of auto-clean (function called directly).

### 49. Image to Text – OCR Text Extractor
- **Status:** Complete
- **Automated test** (`_shared/tests/49-image-to-text-ocr.test.mjs`, 1/1 pass): 49 image to text: selection, local Tesseract, languages, file, paste, copy, export
- **Limitations / not verified:** OCR runs locally (Tesseract.js, 7 languages, 15 MB). Verified: English (exact text, 94% confidence), Arabic letters (spaces between words were lost), English+Urdu setting. Not verified: Hindi, French, German, Spanish and real Urdu text.

### 50. WhatsApp Privacy Shield – Blur Chats & Media
- **Status:** Complete
- **Automated test** (`_shared/tests/50-whatsapp-privacy-shield.test.mjs`, 2/2 pass): blurs every category, slider, category/master switches and command handler; reveal on hover and reveal on click
- **Limitations / not verified:** Tested on a WhatsApp-like test page only, not on real WhatsApp Web; its layout changes can need selector updates. Does not hide online status or last seen. Not affiliated with WhatsApp or Meta. Store review may object to a name that starts with "WhatsApp".
