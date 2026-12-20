# Reader Mode – Distraction-Free Reading

Reader mode for distraction-free reading: a clean view of any article with font, size, width and theme controls.

## Main features
- One click (or Alt+Shift+R) shows the article of the current page in a clean reading view: title, author, site name, text and images, without menus, sidebars, ads or comments.
- Estimated reading time (about 230 words per minute) and word count.
- Font: Serif, Sans-serif, Monospace or System; text size 14–30 px; line spacing; text width (narrow, medium, wide).
- Light, Sepia and Dark themes.
- Your choices are remembered for the next article.
- Esc, the × button or another click on the icon closes the view and returns you to the page where you were.
- Uses Mozilla's Readability library, bundled with the extension (no server, no download).
- Article content is cleaned before it is shown: scripts, frames, forms, event handlers and `javascript:` links are removed.

## How to use
1. Open an article, blog post or news story.
2. Click the Editgoo Reader Mode icon (or press Alt+Shift+R; change the shortcut at `chrome://extensions/shortcuts`).
3. Adjust font, size, spacing, width and theme in the bar at the top.
4. Press Esc to go back to the page.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Gives access to the current tab only after you click the icon or use the shortcut. |
| `scripting` | Runs Readability and draws the reading view in that tab. |
| `storage` | Remembers your font, size, spacing, width and theme on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The Editgoo logo shown in the reading view is listed in `web_accessible_resources` so the page can display it. The extension cannot see other tabs or your browsing history.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below and has no analytics or tracking. Only your display preferences are saved, locally.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome does not allow extensions on `chrome://` pages, other extensions, the Chrome Web Store or the built-in PDF viewer; the icon then shows a red "!" for a few seconds.
- Pages that are not articles (search results, shops, web apps) usually have no clean article; a short message says so.
- Text that a page loads only after scrolling or behind a login or paywall is not included.
- Videos and other embedded frames are removed from the reading view.
- Reading time is an estimate based on word count; it is less accurate for languages written without spaces.

## Files and libraries
- `manifest.json`, `background.js`: toolbar click and keyboard shortcut.
- `content/reader.js`: reading view, sanitising and preferences (injected only when you use the extension).
- `ui/`: Editgoo brand files and logo.
- Third-party: @mozilla/readability 0.6.0, Apache-2.0, `lib/Readability.js` (licence in `lib/LICENSES/readability-LICENSE.txt`).
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license).
