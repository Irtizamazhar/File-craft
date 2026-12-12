# Tab Muter – Mute Tabs & Control Sound

Tab Muter shows which tabs play sound and lets you mute tabs one by one, mute all but the current tab or auto-mute new tabs.

## Main features
- Current tab at the top with a one-click Mute / Unmute button.
- List of tabs that are playing sound or muted, in all windows, with a mute toggle for each one. Click a title to go to that tab.
- Mute all except this tab: mutes every other tab (all windows) and makes sure the current tab can be heard.
- Unmute all.
- Auto-mute new tabs (optional): every tab you open starts muted, except on the sites in your allow list (a site includes its subdomains). If an auto-muted tab moves to an allowed site it is unmuted, and muted again when it leaves.
- Toolbar badge with the number of tabs you can hear right now (can be turned off).
- Keyboard shortcuts: `Alt+Shift+M` mutes or unmutes the current tab, `Alt+Shift+O` mutes all tabs except the current one. Change them at `chrome://extensions/shortcuts`.

## How to use
1. Click the Editgoo Tab Muter icon in the toolbar.
2. Use **Mute** for the current tab, the speaker button next to any tab in **Tabs with sound**, or **Mute all except this tab**.
3. To start new tabs muted, open **Auto-mute**, turn on **Mute new tabs automatically** and add the sites that may always play sound.

## Permissions
| Permission | Why it is needed |
|---|---|
| `tabs` | Reads the title, address and sound state of your tabs to list the ones playing sound, and mutes or unmutes them. Tab data never leaves your device. |
| `storage` | Saves your settings and allow list on this device. |

The extension does not read page content, cookies or your browsing history, does not inject anything into web pages and cannot hear or record any audio: it only uses Chrome's own tab mute switch.

## Privacy
Everything runs on your device. The extension does not collect, send or sell any data, and it has no analytics or tracking. Settings are stored locally with `chrome.storage.local`.

## Known limitations
- "Playing" uses Chrome's own sound indicator, which turns on a moment after a tab starts making sound and stays on for a couple of seconds after it stops.
- Muting is all or nothing per tab: Chrome does not let extensions change the volume of a tab without capturing its audio.
- Auto-mute only applies to tabs opened after you turn it on. Tabs you mute or unmute yourself are left alone from then on.
- Keyboard shortcuts only work if no other extension or program already uses the same keys; you can change them at `chrome://extensions/shortcuts`.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `background.js`: service worker for shortcuts, the badge and auto-mute.
- `js/muter.js`: settings and helpers shared by the popup and the service worker.
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none. UI icons are inlined from Lucide (ISC license).
