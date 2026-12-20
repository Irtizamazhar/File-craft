# Ad Blocker – Block Ads, Pop-ups & Trackers

Ad blocker that stops known ad, pop-under and tracker domains with Chrome's built-in blocking, with per-site on/off and counts.

## Main features
- Blocks requests to 456 known ad, pop-under and tracker domains (plus 8 tracking-pixel addresses) using Chrome's built-in declarativeNetRequest engine, which is fast and never reads the pages you visit.
- Our own curated filter list (MIT licence), grouped into categories: Google ad serving, ad exchanges and networks, sponsored-content widgets, video ads, pop-under networks, mobile ad networks, regional ad networks, analytics, data brokers, ad verification, session recording, social pixels and affiliate tracking.
- Blocks pop-under tabs that come from the serving domains of the listed pop-under networks.
- Per-site on/off: allow ads on a site you want to support or that breaks.
- Pause blocking everywhere with one switch.
- Blocked-request count on the toolbar icon, and in the popup the number blocked on the current page with the top blocked domains.
- Optional: hide empty ad boxes left on the page (needs access to all sites; off by default).
- Settings page with the list size, categories, the sites where ads are allowed, and what a filter list cannot do.

## How to use
1. Install the extension: blocking starts right away.
2. Click the Editgoo icon to see how many requests were blocked on the current page.
3. Switch off **Block ads and trackers on this site** to allow ads on that site, then press **Reload**.
4. Use **Pause blocking everywhere** to stop blocking for a while.
5. Turn on **Hide empty ad boxes on all sites** if you also want leftover ad spaces hidden (Chrome asks for access to all sites).
6. Open the settings page (the (i) button) to see the list and manage the sites where ads are allowed.

## Permissions
| Permission | Why it is needed |
|---|---|
| `declarativeNetRequest` | Lets Chrome block requests to the listed ad and tracker domains and allow everything on the sites you chose. It does not give the extension access to page content. |
| `activeTab` | Lets the popup read the address of the current tab and how many requests were blocked there, only when you click the icon. |
| `storage` | Saves your allowed sites and the pause switch on this device. |
| `scripting` | Registers the optional "hide empty ad boxes" style on the sites you allowed. |
| Optional: access to all sites | Asked only when you turn on "Hide empty ad boxes". Used to add a small style sheet that hides common empty ad containers. You can turn it off at any time. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

Not accessed: the extension does not read or change the text of pages, your browsing history, cookies or passwords, and blocking works without any site access.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. The blocked-request counts come from Chrome and are only shown in the popup. Your allowed sites and settings are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- A filter list blocks whole requests by domain. Ads served from the same domain as the content (for example video ads inside a video site or sponsored posts in a social feed) cannot be blocked this way.
- The list is our own and smaller than community lists (EasyList and similar are not used for licence reasons), so ads from networks that are not listed still show.
- Pop-ups opened by a site's own scripts are not blocked; only pop-under tabs from the serving domains of the listed pop-under networks are.
- Tag managers, consent tools and video ad SDKs (for example Google Tag Manager and Google IMA) are not blocked on purpose, because blocking them breaks many sites and video players.
- Some sites detect blocked ads and show a message or stop working; allow ads on that site from the popup.
- Chrome limits how often the popup may read the per-page count; if it shows "–", close and reopen the popup a little later.
- The list is updated with new versions of the extension; it does not download filter lists.
- Chrome does not allow extensions on `chrome://` pages, other extensions or the Chrome Web Store.

## Files and libraries
- `rules/ads.json`: the blocking rules (static declarativeNetRequest ruleset). `rules/README.md`: every listed domain by category, and the list's MIT licence.
- `background.js`: pause switch, per-site allow rules, badge count and the optional ad-box style.
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `pages/about.html`, `pages/about.css`, `pages/about.js`: list size, categories, allowed sites and limitations.
- `content/cosmetic.js`: optional style that hides empty ad boxes. `js/site-access.js`: Editgoo optional site access helper.
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
