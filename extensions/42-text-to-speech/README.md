# Text to Speech – Read Aloud Any Web Page

Text to speech that reads web pages or selected text aloud with Chrome voices, adjustable speed and pitch, and highlighting.

## Main features
- **Read page** reads the main text of the page (the article or main area; menus, sidebars, footers and ads are skipped).
- **Read selection** reads only the text you selected. The right-click menu **Read aloud** does the same.
- Pause, resume, stop, previous and next sentence.
- Voice list from Chrome (`chrome.tts`), grouped by language; speed 0.5–3×, pitch 0–2 and volume.
- The sentence being read is highlighted on the page and scrolled into view; when the voice reports word positions, the current word is highlighted too. The page itself is not changed (the CSS Highlight API is used).
- Text is spoken sentence by sentence, which avoids the cut-offs some voices have with long texts.
- Reading continues when the popup is closed; it stops when the tab is closed or goes to another page.
- Your voice, speed, pitch and volume are remembered.

## How to use
1. Open a page and click the Editgoo Read Aloud icon.
2. Click **Read page**, or select text first and click **Read selection** (or right-click the selection and choose **Read aloud**).
3. Use the playback buttons and change the voice, speed, pitch or volume at any time; changes apply from the current word.

## Permissions
| Permission | Why it is needed |
|---|---|
| `tts` | Speaks the text with the voices installed in Chrome and your operating system. |
| `activeTab` | Gives access to the current tab only after you click the icon or the menu item. |
| `scripting` | Reads the page or selected text in that tab and draws the highlight. |
| `contextMenus` | Adds **Read aloud** to the right-click menu for selected text. |
| `storage` | Remembers your voice settings (local) and the current reading position (session only). |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension cannot see other tabs or your browsing history.

## Privacy
Editgoo does not sell data and sends nothing except the account check below and has no analytics or tracking. The text is passed only to Chrome's speech engine. Note: some voices marked "(online)" in the list are provided by Google or your system vendor and may process the text on their servers; choose a voice without "(online)" to keep everything on your device.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Available voices depend on your operating system and Chrome; some systems have only one voice or none.
- Word highlighting needs a voice that reports word positions; otherwise only the sentence is highlighted.
- Chrome does not allow extensions on `chrome://` pages, the Chrome Web Store or the built-in PDF viewer. In the PDF viewer, select text and use the right-click **Read aloud**: it is read without highlighting.
- Text inside images, canvases, videos or frames from other websites is not read.
- Sentence splitting follows punctuation, so abbreviations such as "Dr." may cause a short pause.
- Automated tests used a recorded stand-in for the speech engine in addition to Chrome's own; audio output itself could not be listened to in the test environment.

## Files and libraries
- `manifest.json`, `background.js`: speech queue, right-click menu.
- `content/tts-page.js`: text collection and highlighting in the page (injected only when you start reading).
- `js/chunker.js`: splits text into sentences.
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license).
