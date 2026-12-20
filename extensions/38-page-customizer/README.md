# Page Customizer – Font Size, Width & Spacing

Page customizer for easier reading: change font size, line height, spacing, page width and font on any website, saved per site.

## Main features
- **Text size** from 50% to 200%. Paragraphs, lists, tables, quotes, captions, labels and headings are scaled from their own original size, so headings stay bigger than body text and nested text is not scaled twice.
- **Line height** (1.0 to 2.5), **letter spacing** and **word spacing** for body text.
- **Page width**: limits the main content area (`main`, or the largest `article`, or the page body) to a width between 480 and 1,560 pixels and centres it.
- **Font**: site default, system sans-serif, serif, monospace, Georgia, Verdana, Segoe UI or Arial. Icon fonts and code blocks keep their own font.
- **Live preview**: every change is shown on the page while you move the slider.
- **Saved per site**: settings are saved for the website (for example `en.wikipedia.org`) as you change them.
- **Apply automatically** (optional): on every visit to one site, or on all websites that have saved settings, without opening the popup. Settings are applied as the page starts loading.
- **Reset this site** and **Reset all sites**, plus a list of saved sites where you can remove single entries.

## How to use
1. Open a website and click the Editgoo Page Customizer icon in the toolbar.
2. Move the sliders or choose a font. The page changes right away and the settings are saved for this site.
3. Next time you open the popup on this site, your settings are applied again.
4. To apply them without opening the popup, turn on **Every visit to …** (or **All websites with saved settings**) and accept Chrome's permission prompt.
5. Click **Reset this site** to go back to the site's own style.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the popup change the page you are looking at, only after you click the toolbar icon. |
| `scripting` | Adds the small style sheet that applies your settings to that page. |
| `storage` | Saves your settings for each site on this device. |
| Optional host access (one site, or all sites) | Asked only when you turn on "Apply automatically". It lets the extension apply your saved settings when the page loads. Without it, nothing runs on pages until you click the icon. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

The extension does not read page text, form fields, passwords, cookies or browsing history, and it does not use the `tabs` or `history` permissions. When automatic apply is on, the script on each page only reads the saved settings for that site.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Your settings (site name and the values you chose) are stored locally with `chrome.storage.local` and are deleted when you reset them or remove the extension.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome does not allow extensions on `chrome://` pages, other extensions, the Chrome Web Store or (unless you allow it) `file://` pages.
- Text size changes the usual text elements (paragraphs, list items, table cells, quotes, captions, labels and headings). Text placed directly in other elements (some web apps build everything from `div` and `span`) is not resized; use Chrome's page zoom (Ctrl + plus) for those pages.
- Page width picks the main content area automatically. On pages with unusual layouts it may narrow more (or less) than you expect; move the slider to the right end ("Default") to turn it off.
- Original font sizes are recorded once. If a page changes its own font sizes later (for example after you resize the window), reset and re-apply.
- Settings are saved per host name, so `www.example.com` and `example.com` are separate sites.
- Frames inside the page (for example embedded posts) are not changed.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup with the sliders, saved sites and automatic apply switches.
- `content/customizer.js`: the style engine that runs in the page.
- `background.js`: keeps the content script registered for the sites where you turned on automatic apply.
- `js/site-access.js`: Editgoo helper for optional host permissions.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none. Icons: Editgoo logo; small interface glyphs from Lucide (ISC license).
