# Video Trimmer – Cut & Trim Videos in Browser

Video trimmer that cuts a video file to the start and end points you choose and saves the trimmed clip, all on your device.

## Main features
- Click the toolbar button to open the trimmer in a tab, then choose or drop a video (MP4, MOV, WebM, MKV and other formats Mediabunny can read).
- Video preview with play/pause, a timeline with picture thumbnails, and start/end handles you can drag (or move with the arrow keys; Shift for 1 second steps).
- Start and end time fields (minutes:seconds such as `1:05.5`, or plain seconds) and **Set to current time** buttons.
- **Preview selection** plays from the start point and stops at the end point.
- Two ways to cut:
  - **Fast, original quality**: copies the video and sound without re-encoding. Quick and lossless, but the cut starts at the nearest key frame at or before your start point, so the clip can begin a little early.
  - **Exact cut**: re-encodes the clip so it starts and ends exactly where you chose. Slower, and the quality can change slightly.
- Progress bar and **Cancel** while saving. The result is downloaded as `name-trimmed.mp4` (or `name-trimmed.webm` for WebM videos).
- File details (length, size, resolution, video and sound codecs) and clear messages for files that can't be used.

## How to use
1. Click the Editgoo Video Trimmer icon in the toolbar. The trimmer opens in a new tab.
2. Click **Choose video** or drop a video on the page.
3. Drag the coral handles, or type the start and end times, or play the video and click **Set to current time**.
4. Click **Preview selection** to check the cut.
5. Choose **Fast** or **Exact cut** and click **Trim and save**. Chrome saves the clip to your downloads.

## Permissions
The extension only opens its own page when you click its button. It does not read any website.

- Host access to `https://www.editgoo.com/*`: asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website.
- `storage`: remembers the result of the account check on this device.

## Privacy
The video never leaves your computer. It is read and written inside the extension's tab using Chrome's built-in video features (WebCodecs); there is no upload, no analytics and no network access except the account check below.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- **Why not ffmpeg.wasm**: ffmpeg.wasm was considered, but its core (`@ffmpeg/core`) is licensed GPL-2.0-or-later, which does not meet this project's commercial-safe licence rule, and it is about 31 MB. This extension uses **Mediabunny** (MPL-2.0) together with Chrome's WebCodecs instead, the same approach editgoo.com uses.
- Only formats Mediabunny can read are supported: MP4/M4V, MOV, WebM, MKV and MPEG-TS (.ts). AVI, WMV, FLV and other older formats do not open; the trimmer says so.
- Exact cutting needs Chrome to be able to decode and encode the video's codec on your computer. If it can't (for example some HEVC/H.265, ProRes or very high-resolution videos on some PCs), the trimmer says which track is the problem. Fast mode only copies, so it works for more files, but it may need to transcode a track that doesn't fit the output file type.
- MOV, MKV and other non-WebM videos are saved as MP4; WebM videos stay WebM. When re-encoding, Chrome chooses the codec (for example VP9 for WebM, H.264 for MP4 where available).
- Fast mode can start up to one key-frame interval before your start point (often 1–2 seconds, sometimes more for screen recordings). Use **Exact cut** when the first frame matters.
- The whole trimmed clip is built in memory before it is saved, so very long or very large videos (several GB) may fail on computers with little memory. Subtitles and chapter marks are not kept; only the main video track and the main sound track are saved.
- The preview uses Chrome's normal video player. Some files Mediabunny can read (for example certain MKV or HEVC files) can't be previewed; you can still type the times and save.

## Files and libraries
- `background.js`: opens the trimmer page when you click the toolbar button.
- `pages/trimmer.html`, `pages/trimmer.css`, `pages/trimmer.js`: the trimmer.
- `js/trim-core.js`: time formatting and parsing, range checks and file names.
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party: Mediabunny 1.66.7, MPL-2.0 (Mozilla Public License 2.0), unmodified: `lib/mediabunny.min.mjs` (748 KB) and its helper worker `lib/mediabunny.worker.js` (8 KB). Licence: `lib/LICENSES/mediabunny-LICENSE.txt`; source code: https://github.com/Vanilagy/mediabunny. The worker is loaded from the extension's own files because extension pages do not allow workers made from blob: URLs.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license).
- Tests: `_shared/tests/33-video-trimmer.test.mjs` makes test videos in Chrome with Mediabunny (WebM with VP8 + Opus, and MP4 with H.264 + AAC), trims them in the real page (fields, handle drag, Set to current time, preview, fast and exact export, cancel, wrong files) and reads the saved clips back with Mediabunny in Node to check the format and that a 1–3 s cut is about 2 seconds long.
