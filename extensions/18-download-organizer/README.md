# Download Organizer – Auto Sort Downloads

Download organizer that auto sorts new downloads into folders by file type or website, with rename rules and a recent list.

## Main features
- Sorts every new download into a folder by type: Images, Documents, Archives, Audio, Video, Programs or Other (inside `Downloads/Editgoo/` by default; the main folder can be changed or left empty).
- Optional folder per website, for example `Images/example.com/photo.png`.
- Rename rules, checked from top to bottom: match by file extension, website, file type or a regular expression, then choose the folder (`{category}/{site}/{yyyy}-{mm}`) and the file name (`{name}_{date}.{ext}`), with lowercase and spaces-to-dashes options.
- Editable file types (folder names and extensions).
- "Test where a file goes" box in the settings shows the exact path before you download.
- Popup with recent downloads: search, open, show in folder, pause, resume, cancel, download again, remove from the list, and an on/off switch.
- File names are made safe for Windows, macOS and Linux; existing files are never overwritten (Chrome adds a number).

## How to use
1. Install the extension: new downloads are sorted right away.
2. Click the Editgoo icon to see recent downloads and where they were saved, or to turn sorting off.
3. Click the gear icon (or "Folders & rules") to change the main folder, add a folder per website, edit file types or add rename rules.
4. Use "Test where a file goes" to check a rule with any link or file name.

## Permissions
| Permission | Why it is needed |
|---|---|
| `downloads` | Shown by Chrome as "Manage your downloads". Used to choose the folder and name of new downloads and to list, pause, resume, cancel and clear downloads in the popup. |
| `downloads.open` | Lets the popup open a finished file when you click "Open file". |
| `storage` | Saves your settings and a short list of where recent files were sorted, on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

Not accessed: the extension does not read the content of your files, does not read web pages, and does not upload files or send your download list anywhere.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Settings and the list of recent sorting decisions (file path, type and site, last 300) are stored locally with `chrome.storage.local`; removing a download from the list also removes its entry.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome only lets extensions save inside your download folder (Chrome settings → Downloads). The extension cannot move files to other drives or folders outside it.
- Files that were downloaded before the extension was installed, or while it was off, are not moved.
- If "Ask where to save each file before downloading" is on in Chrome, the Save dialog opens with the sorted folder filled in; whatever you pick there wins.
- The website folder uses the page the download came from when Chrome reports it, otherwise the download link's host. Files created by a page (data: links) go to `unknown-site`.
- Only one extension can rename a download: if another installed extension also does it, Chrome uses the one installed last.
- "Open file" and "Show in folder" open your system's file app; Chrome may ask before opening some file types.

## Files and libraries
- `background.js`: decides the folder and name of each new download (`downloads.onDeterminingFilename`).
- `js/rules.js`: sorting, rename rules and safe file names (shared by all pages).
- `popup.html`, `popup.css`, `popup.js`: recent downloads and on/off switch.
- `pages/options.html`, `pages/options.css`, `pages/options.js`: folders, file types, rules and tester.
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
