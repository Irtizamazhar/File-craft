# URL Redirector – Custom Redirect Rules

URL redirector to create custom redirect rules with exact URLs, wildcards, regex or domains, plus a tester and loop checks.

## Main features
- Four rule types: exact URL, wildcard (`*` with `$1`, `$2` … in the target), regular expression (Chrome RE2 syntax with `\1` or `$1`), and domain → domain (keeps the path, query and port; optional subdomains).
- Turn each rule on or off, or pause all redirects with one switch. Rules higher in the list win.
- Optional redirect of pages inside frames.
- Checks before saving: the target must be an http(s) address, regular expressions must be accepted by Chrome, duplicates are refused, and rules that would loop (on themselves or with another rule) are refused.
- Built-in tester: type any address and see where your rules send it, step by step, including loop warnings.
- Uses Chrome's built-in declarativeNetRequest engine: redirects happen inside Chrome without the extension reading your pages.

## How to use
1. Click the Editgoo icon and open **Add rule**.
2. Pick the rule type, enter where to redirect from and to, and press **Save rule**.
3. Chrome asks for access to the source site (or to all sites for rules that can match any site). Redirects only work for sites you allowed.
4. Use the **Test** tab to check an address, and the **Rules** tab to turn rules on/off, edit or delete them.

## Permissions
| Permission | Why it is needed |
|---|---|
| `declarativeNetRequestWithHostAccess` | Lets Chrome redirect matching page requests using your rules. It only works on sites you gave access to. |
| `storage` | Saves your rules on this device. |
| Optional: access to the source sites (or all sites) | Chrome requires host access for redirects. Asked per source site when you save a rule; "Allow all sites" is only needed for regex or wildcard rules that can match any site. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

Not accessed: the extension does not read page content, cookies or your browsing history, and it never sees which pages you open; Chrome applies the rules internally.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Your rules are stored locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Chrome only redirects requests for sites the extension has access to. If you remove the access, the rule stays saved but stops working (the popup shows "Needs access").
- Only page loads (and optionally frames) are redirected, not images, scripts or other files.
- Regular expressions use Chrome's RE2 syntax: no lookarounds or backreferences, and Chrome limits the number of regex rules (about 1,000).
- Loop checks cover the rules themselves and samples of their sources; a regex rule whose target is built from groups can still loop in rare cases, and Chrome then stops with "too many redirects".
- Chrome does not allow redirecting its own pages (`chrome://`), the Chrome Web Store or other extensions.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: rules list, rule form and tester.
- `js/redirect.js`: rule matching, validation, loop checks and conversion to Chrome rules (shared with the background).
- `background.js`: keeps Chrome's dynamic redirect rules in sync with your saved rules.
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
