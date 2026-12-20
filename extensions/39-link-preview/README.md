# Link Preview – See Links Before You Click

Link preview on hover: see the page title, description, image and final destination of a link before you click it.

## Main features
- Rest the pointer on a link (0.6 s by default, adjustable from 0.2 to 2 s) and a small card shows the page title, description, preview image and site name.
- Shows where the link really ends up: short links and redirects show "Redirects to" with the final address.
- Shows problems before you click: a red badge for broken links (for example "404 Not found") and a timeout message for sites that do not answer.
- Recognises files: PDFs, images, video, audio and other downloads are labelled with their type and size, and they are not downloaded in full (only the headers are read; small images are shown in the card).
- "Only while I hold Shift" mode, if you do not want cards to appear on their own.
- Turn previews off on chosen sites, or switch them off everywhere with one switch.
- Esc, scrolling or moving the pointer away closes the card. The card is drawn in its own shadow root, so page styles cannot break it and it does not change the page.
- Skips links that do not open a page: `javascript:`, `mailto:`, `tel:`, links to the same page and `#` anchors.

## How to use
1. Click the Editgoo Link Preview icon in the toolbar.
2. Turn on "On all websites" (Chrome asks for permission). You can also allow only the current site; then previews work on that site for links that stay on the same site.
3. Rest the pointer on any link. To try it once without giving permanent access, click "Preview links on this page now"; it works on the current tab until you reload it.
4. Adjust the waiting time, Shift mode and images in Settings. Use "Turn off on <site>" for sites where you do not want cards.

## Permissions
- `activeTab` and `scripting`: run the preview script in the current tab when you click "Preview links on this page now".
- `storage`: keep your settings (on/off, waiting time, Shift mode, images, sites where previews are off) on your device.
- Optional host access (`<all_urls>`), only after you turn it on: it is needed for two things. 1) Running the preview script on the pages you visit. 2) Opening the hovered link in the background to read its title and description. Without access to the link's site, the card says the preview is not available. You can turn access off in the popup at any time.
- Host access to `https://www.editgoo.com/*`: asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website.
- `alarms`: repeats the account check about every 30 minutes, so the extension stops after you sign out.

## Privacy
- When you rest the pointer on a link, the extension requests that link from its website, like a browser would when you click it, but **without your cookies or logins** and without telling the site which page you came from (no referrer). Because no cookies are sent, hovering a "log out" or "delete" link cannot do anything to your account.
- Only the first 512 KB of a page are read, to find its title, description and preview image. Files such as PDFs or videos are checked with a header request only.
- Previews are kept in memory for 10 minutes so the same link is not requested again; they are never saved to disk.
- The links you preview are not sent to Editgoo or anyone else. No analytics, no tracking, no remote code.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- The link's website sees a request from your IP address when you hover a link (the same as visiting it, but without cookies). If you do not want that for some sites, turn previews off there or use Shift mode.
- Pages behind a login show the login page or an error, because your cookies are not sent. Some sites block automated requests and show no title.
- Pages that build their content with JavaScript and have no title or description tags in their HTML show only the address.
- Links that open with JavaScript (buttons, `javascript:` links) or with a click handler that changes the address are not previewed.
- Chrome does not allow extensions on its own pages (chrome://, the Chrome Web Store, some PDF viewers), so previews do not work there.
- Cards only appear for links in the page itself, not inside cross-origin frames.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup with the on/off switch, site access, settings and the list of sites where previews are off.
- `content/preview.js`: runs in the page, watches the pointer and draws the preview card.
- `background.js`: requests the link (without cookies), reads its title, description and image, and keeps a short in-memory cache. Also keeps the content script registered for the sites you allowed.
- `js/meta-parser.js`: reads the title, description, Open Graph and Twitter card tags from the page HTML.
- `js/site-access.js`: Editgoo helper for optional host permissions.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none.
