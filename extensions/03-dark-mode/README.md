# Dark Mode – Dark Theme for Every Website

Dark mode for any website: a comfortable dark theme with brightness and contrast controls, per-site on/off and saved preferences.

## Main features
- **Dark theme for any website** with one switch. Text and backgrounds are inverted while photos, videos, canvases, embedded frames and large background images keep their real colours.
- **Brightness and contrast** sliders (50% to 150%) that change open pages live.
- **Per-site on/off**: your choice is saved for each website. Sites you turn off stay light even when dark mode is on for all websites.
- **Apply automatically** (optional): always dark on one site, or on all websites. Pages open dark straight away, without a white flash.
- **Leaves dark sites alone**: pages that already have a dark background are not inverted (you can still turn them on).
- Dialogs, pop-ups and fullscreen elements are darkened too.
- **Your sites** list to review or forget per-site choices.

## How to use
1. Open a website and click the Editgoo Dark Mode icon in the toolbar.
2. Turn on the big switch. The page turns dark immediately and the choice is saved for this site.
3. Adjust **Brightness** and **Contrast** if you like.
4. To keep the site dark after reloading without opening the popup, turn on **Always dark on …**. For every website, turn on **Dark mode on all websites**. Chrome asks for permission the first time.
5. Turn the big switch off on any site where you prefer the original look.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Darkens the page you are looking at, only after you click the toolbar icon. |
| `scripting` | Adds the dark style sheet to that page. |
| `storage` | Saves brightness, contrast and your per-site choices on this device. |
| Optional host access (one site, or all sites) | Asked only when you turn on "Always dark" or "all websites", so pages can open dark without a white flash. Without it, nothing runs on pages until you click the icon. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

The extension does not read page text, form fields, passwords, cookies or browsing history, and it does not use the `tabs` or `history` permissions. The script on each page only reads your dark mode settings.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Settings are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- The dark theme uses a colour filter. It works on almost every site, but some colours (brand colours, coloured emoji, charts drawn on a page) look different from a hand-made dark theme.
- Small icons and SVG images are inverted with the page so dark icons stay visible; a few coloured logos may look different.
- "Already dark" detection looks at the page background. A site with a light background that is mostly covered by dark content may still be inverted; turn it off with the switch.
- Embedded frames (for example a video or map from another site) keep their original colours.
- Without "Apply automatically", a site you turned on is darkened again only when you open the popup.
- Chrome does not allow extensions on `chrome://` pages, other extensions, the Chrome Web Store, the built-in PDF viewer or (unless you allow it) `file://` pages.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `content/dark.js`: the dark theme engine that runs in the page.
- `background.js`: registers the script for the sites where you turned on automatic dark mode.
- `js/site-access.js`: Editgoo helper for optional host permissions.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none. Icons: Editgoo logo; the moon glyph is from Lucide (ISC license).
