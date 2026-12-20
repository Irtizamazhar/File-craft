# Split Screen – View Two Tabs Side by Side

Split Screen places two tabs side by side in two windows on your screen, with an adjustable width, swap and one-click restore.

## Main features
- Split in one click: the tab you are on stays on the left, the tab you pick goes on the right. Pick any open tab (with search), type an address, or open a new tab on the right.
- Both windows fill the usable area of the screen the browser window is on (the taskbar or dock is left free); the popup measures it when you start the split, so no extra permission is needed.
- Width slider from 30/70 to 70/30; both windows resize together.
- Swap sides: the two windows change places.
- Restore: the right tab goes back to the window and position it came from (with its pin and tab group when possible) and the original window gets its old size or maximised state back.
- If you close one of the two windows yourself, the split simply ends.

## How to use
1. Open the tab you want on the left and click the Editgoo Split Screen icon.
2. Click the tab you want on the right (or type an address and click **Open**).
3. Open the popup again to change the width, **Swap sides** or **Restore**.

## Permissions
| Permission | Why it is needed |
|---|---|
| `tabs` | Lists your open tabs (title and address) so you can pick the one for the right side, and moves tabs between windows. Tab data never leaves your device. |
| `storage` | Remembers the current split (window positions to restore) until you restore it or close Chrome. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read page content, cookies or your browsing history, and it injects nothing into web pages.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. The split state is kept in `chrome.storage.session` and is cleared when Chrome closes.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome extensions cannot show two pages inside one tab, and most sites refuse to be shown in frames, so the split uses two separate browser windows next to each other. Each window keeps its own tab strip and address bar.
- The split uses the screen that shows the window you start from. With several screens, both windows go on that screen.
- A maximised or full-screen window is first made normal so it can be resized; Restore makes it maximised or full screen again.
- Chrome has a minimum window width (about 500 px). On a small screen, or with a 30/70 split on a narrow screen, Chrome keeps the narrow window at that minimum and the two windows overlap a little. Window borders may also change the sizes slightly.
- Restore puts a tab back where it was; if its old window was closed in the meantime, it goes into the left window.
- A split is not kept when Chrome restarts.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `background.js`: service worker that creates, resizes, swaps and restores the windows (the popup closes when windows move).
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none.
