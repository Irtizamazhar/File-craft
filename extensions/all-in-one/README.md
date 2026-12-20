# Editgoo All-in-One – Text, PDF, Image & QR Tools

Text, unit, password, QR code, screenshot, image and PDF rotation tools in one popup, working on your device.

## Main features
- **Text:** count words and characters, and change the case (upper, lower, title, sentence, camel, snake, kebab).
- **Units:** convert common measurements.
- **Password:** create strong random passwords from 8 to 128 characters.
- **QR code:** make a QR code for a link or text and save it as a PNG.
- **Screenshot:** save the visible part of the current tab as a PNG.
- **Image:** resize a JPG, PNG or WebP image and save it as a PNG.
- **PDF:** rotate all pages of a PDF to the right.
- **Web tools:** links that open Editgoo tools on www.editgoo.com. These are web pages, not part of the extension.

It contains the tools listed above. It does not contain all 50 separate Editgoo extensions.

## How to use
1. Click the Editgoo icon in the toolbar.
2. Choose a tool. To work with files comfortably, click **Open in a tab**.
3. Save or copy the result.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Takes the screenshot of the current tab, only when you open the popup and click **Capture visible part**. |
| `storage` | Remembers the website tools you opened last. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

## Privacy
Text, passwords, images and PDFs are processed on your device and are not stored or uploaded. Only the last website tools you opened are saved, with `chrome.storage.local`. The extension makes no network requests except the account check below and has no analytics or tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- The screenshot covers the visible part of the page. Chrome does not allow it on its own pages or the Chrome Web Store.
- Files can be up to 20 MB. PDFs can have up to 100 pages and cannot be protected with a password.
- Passwords are not saved; keep them in a password manager.
