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

The extension does not read page content, form fields, cookies or browsing history, and it does not use the `tabs` or `history` permissions.

## Privacy
Everything runs on your device. The extension does not collect, send or sell any data, and it has no analytics or tracking. Settings are stored locally with `chrome.storage.local`.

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
