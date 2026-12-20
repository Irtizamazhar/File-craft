# Video Speed, Loop & Hide Shorts for YouTube

Video speed control up to 16x, loop, cinema mode, frame screenshots and options to hide Shorts, comments and recommendations.

Editgoo Video Tools is an independent extension. It is not affiliated with, endorsed by or sponsored by YouTube or Google. "YouTube" is used only to say which website the extension works on. **This extension never downloads videos** and has no option to do so.

## Main features
- **Playback speed from 0.25× to 16×**, beyond YouTube's own 2× limit: − / + buttons, presets, a slider, and keys on the page (`[` slower, `]` faster, `\` back to 1×). A small label on the player shows the new speed.
- **Remembered speed**: new videos start at your chosen speed (can be turned off). If you pick a speed in YouTube's own menu, that choice is kept.
- **Loop video**: the current video, and the next ones you open, repeat until you turn it off.
- **Hide Shorts** (shelves, Shorts items in feeds and search, the Shorts menu entries), **hide comments**, **hide recommendations and end screens**, and **hide the home page feed**.
- **Cinema mode**: dims everything around the player and switches YouTube to its wider theater size.
- **Frame screenshot**: saves the current frame of the video as a PNG image (only that single picture; the video itself is never downloaded).

## How to use
1. Open a video on YouTube and click the Editgoo Video Tools icon in the toolbar.
2. Choose a speed with − / +, a preset or the slider. On the page you can also press `[`, `]` and `\`.
3. Turn on **Loop video** or **Cinema mode** if you like.
4. Click **Save current frame as PNG** to save the picture you are looking at.
5. Use the **Hide on YouTube** switches to hide Shorts, comments, recommendations or the home feed.

## Permissions
| Permission | Why it is needed |
|---|---|
| Host access to `https://www.youtube.com/*` only | Runs the speed, loop, hide and cinema features on YouTube pages. The extension does not run on any other website. |
| `storage` | Saves your options and your default speed on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

The extension does not read your YouTube account, watch history, comments, cookies or video data, and it does not use the `tabs`, `history` or `downloads` permissions.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Frame screenshots are created in your browser and saved straight to your computer. Settings are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Above 4× Chrome plays video without sound, and the maximum speed the browser supports is 16×.
- YouTube changes its page layout from time to time. If a hide option or cinema mode stops working, the selectors (kept in one file, `content/selectors.js`) need an update.
- Frame screenshots do not work on protected (DRM) videos such as paid movies; you will see a message instead.
- Keyboard keys do nothing while you type in the search box or a comment.
- Works on `www.youtube.com` (not `m.youtube.com`, YouTube Music or embedded players on other sites).
- Tested on a local mock page that copies YouTube's structure; the real YouTube site could not be tested automatically (no network in the test setup).

## Files and libraries
- `content/selectors.js`: all YouTube selectors in one place.
- `content/video-tools.js`: speed, loop, hide options, cinema mode and frame screenshot.
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none. Icons: Editgoo logo; the camera glyph is from Lucide (ISC license).
