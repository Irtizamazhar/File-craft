# Volume Booster – Increase Sound up to 600%

Volume Booster raises or lowers the sound of one tab from 0% to 600%, with a soft limiter, mute buttons and a list of audio tabs.

## Main features
- Volume slider for the current tab from 0% to 600% in 10% steps, plus presets (0, 50, 100, 150, 200, 300, 400, 600%). Each tab has its own volume.
- Soft limiter (on by default): above 100% loud parts are rounded off just below full scale instead of clipping harshly. You can turn it off for a clean, purely linear boost.
- Output level meter while a tab is boosted, with a clipping warning when the limiter is off.
- Mute and unmute the current tab, or any tab in the list.
- Tabs with sound: tabs that are playing, muted or boosted, in all windows. Click a title to go to that tab.
- Toolbar badge with the boost percentage on boosted tabs.
- Reset to 100% stops the boost and releases the tab capture. Closing a boosted tab also ends its boost.

## How to use
1. Open the tab that plays sound and click the Volume Booster icon.
2. Drag the slider or click a preset. The first change starts the boost; Chrome then shows its "sharing this tab" icon on that tab.
3. Click Mute to silence the tab, or use the toggles in the "Tabs with sound" list.
4. Click "Reset to 100% and stop boosting" (or set 100%) to go back to normal and end the capture.

## Permissions
| Permission | Why |
| --- | --- |
| `tabCapture` | Reads the audio of the tab you chose (only after you click the icon and change the volume) so it can be played louder or quieter. |
| `offscreen` | A hidden extension page plays the boosted audio; service workers cannot play sound. |
| `tabs` | Shows the titles and addresses of the current tab and of tabs that play sound, mutes and unmutes tabs, and switches to a tab you click. |
| `storage` | Remembers the limiter setting and which tabs are boosted (the list of boosted tabs is cleared when Chrome closes). |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

Not accessed: the content of web pages (no content scripts), your microphone, camera or screen, and your browsing history. The extension never records or saves audio.

## Privacy
All audio processing happens on your computer inside Chrome. Nothing is uploaded, recorded, stored or shared, and there is no analytics or tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- What "600%" means: the extension really multiplies the tab's audio by up to 6.0 (about +15.6 dB). Tests prove this for the gain chain (offline rendering: a 0.1 sine comes out at 0.6) and for the same chain playing live with the level meters (output is 6.0 × input). The live measurement of a real captured tab could not be made in the automated headless test, because headless Chrome hands the extension silent tab audio; the capture itself, the gain stored and applied to the live graph, mute, reset and tab close were tested.
- Sound can only be 6× louder if it starts quiet. Digital audio cannot go above full scale, so already loud audio gets limited (limiter on) or distorts (limiter off) instead of getting 6× louder. How loud it finally sounds also depends on your system volume and speakers.
- While a tab is boosted, Chrome shows a "sharing this tab" indicator. Stopping the sharing from Chrome's indicator ends the boost.
- Chrome pages (`chrome://`, the Chrome Web Store, other extensions' pages) cannot be boosted.
- Only one capture per tab is possible: if another extension or a site is already capturing the tab, the boost cannot start.
- Protected (DRM) audio on some streaming sites may be silent or unchanged while boosted.
- Boosting can add a small delay to the tab's sound (not measured).
- After the browser restarts, boosts are not restored: Chrome needs a new click on the icon for each capture.
- The limiter is a fixed soft-clipping curve (WaveShaper) rather than a DynamicsCompressor, because a compressor also changes the level of quiet sound and adds automatic make-up gain, which would make the volume percentage inaccurate.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `background.js`: service worker that starts and stops boosts, keeps the state and the badge, and follows tab mute and tab close.
- `offscreen.html`, `offscreen.js`: hidden page that plays the captured tab audio through the gain chain and measures the levels.
- `js/boost-chain.js`: the gain and soft-limiter chain (Web Audio GainNode and WaveShaperNode).
- `ui/`: Editgoo brand styles, helpers and logo.
- Third-party libraries: none. UI icons are inlined from Lucide (ISC license).
