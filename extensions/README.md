# Editgoo Chrome extensions

Fifty separate Chrome extensions and one All-in-One extension (Manifest V3, plain HTML/CSS/JavaScript, no build step) published under the Editgoo brand. They live next to the website code but are **not part of the website**: Next.js does not build, serve or deploy anything in this folder.

The status, test results and limitations of every extension are in [STATUS.md](STATUS.md).

## Folder layout
```
extensions/
├── README.md            this file
├── STATUS.md            all 50 extensions: store name, folder, status, what was tested, limitations
├── _shared/             development resources only (not shipped as a whole)
│   ├── catalog.json     store names, folders, short names, icon glyphs (single source of truth)
│   ├── BUILD-GUIDE.md   rules and patterns used for every extension
│   ├── SPECS.md         the feature list and implementation notes for each extension
│   ├── ui/              brand.css, ui.js, editgoo-logo.png (copied into every extension's ui/ folder)
│   ├── js/              site-access.js (optional host permissions helper, copied where needed)
│   ├── brand/           Editgoo logo files and the icon preview sheet
│   ├── template/        starting point for a new extension
│   ├── tests/           browser test harness, test pages and one test file per extension
│   └── tools/           package.json for the development tools (puppeteer-core, sharp, Lucide, library sources)
├── RELEASE.md           permissions, privacy answers and package list for the Chrome Web Store (generated)
├── scripts/
│   ├── release.mjs      adds the account check to every extension; writes RELEASE.md and the website's catalog
│   ├── zip-all.cmd      Windows: one ZIP per extension into dist\ (double-click or run)
│   ├── zip-all.ps1      the PowerShell script behind zip-all.cmd
│   ├── validate.mjs     checks manifests, files, syntax, remote code, README format
│   ├── test-all.mjs     runs every browser test
│   └── make-icons.mjs   draws icons/icon16|32|48|128.png from the logo and a Lucide glyph
├── dist/                generated ZIP files only (ignored by git)
└── 01-full-page-screenshot/ … 50-whatsapp-privacy-shield/   one self-contained extension per folder
```

Each extension folder contains its own `manifest.json`, popup and pages, `background.js` when needed, `content/` scripts, `lib/` third-party files with their licences, `ui/` brand files, `icons/` and a `README.md` with the store description (first line, main features, how to use, permissions, privacy, known limitations).

## Try an extension in Chrome
1. Open `chrome://extensions` (Edge: `edge://extensions`).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked**.
4. Select the extension's folder, for example `File-craft/extensions/01-full-page-screenshot/`.
5. Pin it from the puzzle-piece menu and click its icon.

Repeat for any other extension. After you change files, click the reload arrow on the extension's card. Chrome writes a `_metadata/` folder into extensions that ship a static blocking rule list (for example 02 and 48) when they are loaded unpacked; it is harmless, and the ZIP script leaves it out.

## Account check
Every extension is free and works while its user is signed in at www.editgoo.com and has activated it at www.editgoo.com/extensions. `_shared/ui/account.js` does this. Edit only that file, then run `node scripts/release.mjs <website folder>`; it copies the file into every extension, keeps manifests and READMEs in step, and writes the website's `lib/extension-catalog.json`.

## Make the ZIP files for the Chrome Web Store
- Double-click `scripts\zip-all.cmd`, or run `scripts\zip-all.cmd` in a terminal. Only some: `scripts\zip-all.cmd 01 12 49`.
- Result: `dist\<folder>-v<version>.zip`, one per extension, `manifest.json` at the root of each ZIP. `dist/` is ignored by git.

## Checks and tests (development only)
Install the development tools once, **inside `extensions/_shared/tools` only** (never in the website root):
```
cd extensions/_shared/tools
npm install
cd ../..
node scripts/validate.mjs           # all extensions, or: node scripts/validate.mjs 07 12
node scripts/test-all.mjs           # browser tests in headless Chrome, or: node scripts/test-all.mjs 07
node --test _shared/tests/07-password-generator.test.mjs   # one extension
```
The tests load each extension into a temporary copy, start a local test web server, click the real toolbar button (so `activeTab` is granted as for a user) and fail on any uncaught error. They use the installed Chrome (`EG_BROWSER=edge` for Edge, or `EG_BROWSER_PATH=...`). `EG_TEST_SLOTS` limits how many browsers run at once (default 2).

## Publishing checklist (per extension)
1. Run `node scripts/validate.mjs NN` and `node --test _shared/tests/NN-*.test.mjs`.
2. Run `scripts\zip-all.cmd NN` and upload `dist\NN-…zip` in the Chrome Web Store developer dashboard.
3. Store listing: name = `manifest.json` name; description = the extension's README (first line + sections); category; screenshots 1280×800; small promo tile 440×280 (optional).
4. Privacy tab: use the answers in [RELEASE.md](RELEASE.md) (the account check sends the Editgoo sign-in cookie to Editgoo); justify each permission with the README "Permissions" table.
5. Raise `version` in `manifest.json` for every update.

## How this folder stays out of the website
- Website config files are unchanged. `tsconfig.json` only includes `**/*.ts` and `**/*.tsx`, and this folder contains no TypeScript files (`validate.mjs` blocks them). `npm run lint` only checks `app`, `components` and `lib`, and `next build` lints only its default folders.
- The existing `.gitignore` already ignores `dist/` and `node_modules/` at any depth, so `extensions/dist/` and `extensions/_shared/tools/node_modules/` are not tracked.
- Nothing here is imported by the website, so Next.js never bundles or deploys it.

## Licences
- Extension code and Editgoo logo: © Editgoo.
- Toolbar glyphs in the icons: [Lucide](https://lucide.dev) (ISC).
- Third-party libraries are listed in each extension's README with their licences, and their licence texts are in that extension's `lib/LICENSES/`. Only permissive licences are used (MIT, BSD-3-Clause, Apache-2.0, MPL-2.0, ISC). ffmpeg.wasm was not used because its core is GPL-2.0-or-later; the video trimmer uses Mediabunny (MPL-2.0) instead.
