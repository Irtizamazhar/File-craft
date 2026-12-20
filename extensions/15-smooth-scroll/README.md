# Smooth Scroll & Auto Scroll

Smooth scroll for your mouse wheel with adjustable step and speed, plus hands-free auto scroll with a speed control.

## Main features
- **Smooth mouse-wheel scrolling**: each wheel notch glides instead of jumping. It scrolls the element under the pointer (side panels, chat boxes, long lists) or the page.
- **Adjustable**: step size (40 to 400 px per notch), smoothness (animation time 100 to 1,000 ms) and optional acceleration when you spin the wheel quickly.
- **Per-site control**: turn smooth scrolling on for one site, or on all websites with a list of sites where it stays off.
- **Auto scroll**: hands-free scrolling at 10 to 1,000 pixels per second, started from the popup or with **Alt+Shift+S**.
- **Floating control** while auto scrolling: pause/resume, slower, faster and stop. On the page: `+` / `−` change the speed, `Space` pauses, `Esc` stops. It stops by itself at the end of the page.
- The last auto-scroll speed and all settings are remembered.

## How to use
1. Click the Editgoo Smooth Scroll icon in the toolbar.
2. **Auto scroll**: click **Start auto scroll** (or press **Alt+Shift+S** on any page). Use the floating control or the keys above to change speed, pause or stop.
3. **Smooth scrolling**: turn on **On this site** (or **On all websites**) and accept Chrome's permission prompt. Adjust step size and smoothness with the sliders; changes apply immediately.
4. To turn it off for one site while "all websites" is on, open the popup on that site and switch **On this site** off.
5. You can change the keyboard shortcut at `chrome://extensions/shortcuts`.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Starts auto scroll on the page you are looking at, only after you click the icon or press the shortcut. |
| `scripting` | Runs the small scrolling script on that page. |
| `storage` | Saves your settings and the sites where smooth scrolling is on or off, on this device. |
| Keyboard shortcut (`commands` manifest key, not a permission) | Alt+Shift+S starts and stops auto scroll. |
| Optional host access (one site, or all sites) | Asked only when you turn smooth scrolling on for a site or for all websites, because smooth scrolling must run as soon as the page opens. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

The extension does not read page content, form fields, cookies or browsing history, and it does not use the `tabs` or `history` permissions.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Settings are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Smooth scrolling is meant for notched mouse wheels. Touchpads, free-spinning wheels that send very small steps, Ctrl/Shift/Alt + wheel (zoom and sideways scrolling) and horizontal scrolling keep the browser's own scrolling.
- If your system asks for reduced motion (Windows "Animation effects" off), smooth scrolling is not applied. Auto scroll still works because you start it yourself.
- Pages that build their own scrolling (some maps, editors, games and "scroll-jacking" sites) may not react to smooth scrolling.
- Content inside embedded frames (for example videos or maps from other sites) is not smoothed.
- Auto scroll pauses while the tab is in the background, because Chrome stops animations in hidden tabs.
- Chrome does not allow extensions on `chrome://` pages, other extensions, the Chrome Web Store or (unless you allow it) `file://` pages.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `content/smooth.js`: smooth wheel animation, auto scroll and the floating control.
- `background.js`: keyboard shortcut and registration of the script for the sites you turned on.
- `js/site-access.js`: Editgoo helper for optional host permissions.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none. Icons: Editgoo logo; small interface glyphs drawn after Lucide (ISC license).
