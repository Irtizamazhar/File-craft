# Keyword Blocker – Hide Posts & News by Word

Keyword blocker that hides or blurs posts, news and comments containing words you choose, with per-site lists and controls.

## Main features
- **Hide posts by keyword**: any post, article, list item, card or comment that contains one of your words is hidden.
- **Blur instead of hide**: blurred posts show a "Click to show" label, so you can still open one on purpose (mouse or keyboard).
- **Whole-word matching** (default, case-insensitive): "art" does not match "start". Turn it off to match parts of words. Phrases with several words work too.
- **Keyword lists**: one list for all sites plus an extra list for each site.
- **Per-site rules**: turn blocking off on a site, or give a site its own post container (a CSS selector) when automatic detection is not precise enough.
- **Infinite feeds**: new posts are checked as they appear.
- **Hidden count** on the toolbar badge and in the popup.
- **Enable/disable** everywhere with one switch.
- **Run automatically** (optional): on one site or on all websites, as the page loads.

## How to use
1. Click the Editgoo Keyword Blocker icon in the toolbar.
2. Type words in the box (separate several with commas) and click **Add**. Posts containing them disappear right away.
3. Use the **This site** tab for words that should only be blocked on the current website.
4. Choose **Hide post** or **Blur post**, and whether to match whole words only.
5. To block keywords as pages load without opening the popup, turn on **Always on for …** or **On all websites** and accept Chrome's permission prompt.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Checks the page you are looking at, only after you click the toolbar icon. |
| `scripting` | Runs the keyword check on that page. |
| `storage` | Saves your keyword lists and settings on this device. |
| Optional host access (one site, or all sites) | Asked only when you turn on "Run automatically", so feeds are filtered as they load. Without it, nothing runs on pages until you click the icon. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

The page text is checked inside the page only. The extension does not store, copy or send page text, form fields, cookies or browsing history, and it does not use the `tabs` or `history` permissions.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Your keywords and settings are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Posts are found automatically (articles, list items, cards, tweets and similar). On some sites a whole section or a small part of a post may be hidden instead; set a post container for that site under "Post container for this site".
- Text inside images, videos and embedded frames (for example embedded posts from other sites) cannot be checked.
- What you are typing in a text box is never hidden.
- Without "Run automatically", posts are hidden when you open the popup; new posts in that tab are hidden too until the page reloads.
- Chrome does not allow extensions on `chrome://` pages, other extensions, the Chrome Web Store or (unless you allow it) `file://` pages.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `content/blocker.js`: keyword matching, hiding/blurring and the feed observer.
- `background.js`: registers the script for the sites you allowed and updates the badge count.
- `js/site-access.js`: Editgoo helper for optional host permissions.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none. Icons: Editgoo logo.
