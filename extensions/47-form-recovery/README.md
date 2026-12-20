# Form Recovery – Autosave Typed Text

Autosaves text you type in ordinary web forms on your device and puts it back on request. Never saves passwords or card data.

## Main features
- Autosave for the sites you choose (one site or all sites): text you type into ordinary text fields and text areas is saved on this device about 1 second after you stop typing, and when you leave or close the page.
- Recover text after a page was closed, reloaded or crashed: open the page again, click the Editgoo icon and press **Restore** next to the text you want. Nothing is ever filled in by itself, and forms are never submitted.
- **Copy** puts saved text on the clipboard (useful when the page has changed and the field is gone).
- The toolbar icon shows how many texts are saved for the page you are on (on sites with autosave on).
- Clear delete controls: delete one saved text, all text of a page, or everything (each asks for a second click). Saved text is also deleted automatically after 7 days (1, 3, 7, 14 or 30 days in Settings), and at most the 500 newest texts are kept.
- Turn autosave off for one site, even when it is on for all sites.
- Not saved, ever:
  - password fields, one-time codes and PINs;
  - payment card fields (number, name on card, expiry, security code), IBAN, bank account and routing numbers;
  - fields whose name, id, label or placeholder mention passwords, cards, CVV/CVC, IBAN, SSN/social security, passport, PIN, OTP, passcode, secret, token, account, routing, tax or licence numbers;
  - every field of a form that also has a password, payment or one-time-code field (so the username of a login form is not saved either);
  - rich text editors (`contenteditable`), hidden fields, read-only fields, fields inside an element marked `data-private`, and (by default) fields marked `autocomplete="off"`;
  - text that contains a valid card number, IBAN or US social security number, even in an ordinary field (an earlier saved copy of that field is deleted);
  - anything in incognito windows (the extension is not allowed there).

## How to use
1. Open a site where you write longer text (support forms, comments, applications) and click the Editgoo Form Recovery icon.
2. Turn on **Autosave on this site** (Chrome asks for access to the site) or **Autosave on all sites**.
3. Type as usual. If the page is lost, open it again, click the icon and press **Restore** (or **Copy**) next to the saved text.
4. Delete saved text at any time in **This page** or **All saved**.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the popup find the saved fields on the current page and restore text into one, only when you click. |
| `scripting` | Runs the restore helper (on your click) and the autosave script on the sites you allowed. |
| `storage` | Saves the typed text and settings on this device (`chrome.storage.local`). |
| `alarms` | Deletes old saved text once an hour. |
| Optional: access to a site or all sites (`<all_urls>`, asked only when you turn autosave on) | Autosave has to run on the page while you type. Turn it off at any time; the access is then removed. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension does not read passwords, cookies, your history or page content. On sites with autosave on it only reads the text you type into ordinary fields that pass the checks above.

## Privacy
Saved text, the page address and the page title stay on this device in `chrome.storage.local`. Nothing is uploaded or shared, there are no analytics and no tracking. Saved text is deleted after the number of days you choose. The extension does not run in incognito windows.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Autosave only works on sites where you turned it on, and starts on the current tab right away (other open tabs of that site after a reload).
- Only plain text inputs (`text`, `search`, `email`, `url`, `tel`, `number`) and text areas are saved: not rich text editors, select menus, checkboxes, fields in embedded frames or fields inside web components (shadow DOM).
- Only text you type is saved; text that a page script sets by itself is not.
- The sensitive-field checks are based on field types, autocomplete tokens, names and labels, and on card/IBAN/SSN patterns in the text. A site that gives a sensitive field a neutral name, in a form without password or payment fields, cannot be recognised. Turn autosave off on such sites.
- Text is saved per page address (without `#fragment` and common tracking parameters). If a site shows the form under a different address, the saved text appears under the old address (see **All saved**) and can be copied from the page where it was saved.
- A field is found again by its form number and its name, id or label. If the page changes its form, **Restore** may not find the field; **Copy** still works.
- At most 20,000 characters are saved per field.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: saved text, restore/copy/delete, autosave switches and settings.
- `content/recorder.js`: the autosave page script (sites you allowed only).
- `content/fields.js`, `js/sensitive.js`: which fields may be saved, field names, and the restore helper.
- `background.js` + `js/site-access.js`: registers the page script for the sites you allowed, the toolbar count, and deleting old text.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license), inlined as SVG.
