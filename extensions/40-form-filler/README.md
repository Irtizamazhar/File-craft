# Form Filler – Autofill Forms in One Click

Form filler that autofills contact and address forms in one click from local profiles, never passwords or payment fields.

## Main features
- Profiles with ordinary contact details: first, middle and last name, email, phone, company, job title, address lines, city, state/province, postal code, country, website, birthday (optional) and up to 20 custom fields.
- One click fills the current page: **Fill this page** in the popup, the right-click item **Fill this form** on a form field, or the shortcut **Alt+Shift+F** (default profile). Filling only ever happens when you ask for it.
- Fields are recognised by their `autocomplete` attribute first, then by their label, name, id, placeholder and aria-label (basic English, Spanish, French, German, Italian, Portuguese and Dutch words). Drop-downs are matched by value or text (countries also by their two-letter code).
- Works with pages built with React, Vue or Angular: values are set the native way and `input`/`change` events are sent.
- The popup shows how many fields it can fill before you click, and afterwards: "Filled 10 fields, skipped 8 sensitive fields."
- Fields that already contain text are left alone unless you tick "Replace text that is already in fields". Filled fields are outlined for a moment so you can check them.
- Several profiles (for example Personal and Work), a default profile, duplicate, edit and delete.

### What it never does
- It never saves or fills passwords, payment card details (number, name on card, expiry, security code), IBAN or other bank/account numbers, social security or national ID numbers, passport or licence numbers, PINs, one-time codes or other secret codes. Profiles have no such fields, and custom fields with such labels or values that look like card numbers or IBANs are refused.
- Sensitive page fields are skipped: `type="password"`, `autocomplete` values `cc-*`, `current-password`, `new-password`, `one-time-code`, `transaction-*`, and fields whose name, id or label mentions card, CVV/CVC, IBAN, SSN, OTP, PIN, password, account, routing, tax ID and similar words.
- It never submits a form or clicks buttons. Hidden, disabled and read-only fields are skipped, and so are off-screen "honeypot" fields.

## How to use
1. Click the Editgoo Form Filler icon and open **Profiles** → **New profile**. Enter your details and click **Save profile**.
2. Open a page with a form, click the icon and click **Fill this page** (or press Alt+Shift+F, or right-click a field → **Fill this form**).
3. Check the filled fields and submit the form yourself.

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the extension fill the tab you are on, only after you click the icon, the right-click item or the shortcut. |
| `scripting` | Runs the form-filling script in that tab at that moment. |
| `storage` | Saves your profiles and settings on this device (`chrome.storage.local`). |
| `contextMenus` | Adds "Fill this form" to the right-click menu of form fields. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension has no access to other sites and nothing runs on pages in the background. It does not read your browsing history, cookies or what you type, and it does not store anything from the pages it fills.

## Privacy
Profiles are stored only on this device with `chrome.storage.local`. Nothing is uploaded, synced to a server or shared, and the extension has no analytics or tracking and makes no network requests except the account check below. When you fill a page, your profile values are written into that page's fields, so that website receives them if you submit the form.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Only the main page is filled; fields inside embedded frames from other sites (some payment or sign-up widgets) are not.
- Matching is based on labels and attribute names, so unusual forms may leave some fields empty or need a custom field. Always check the result before submitting.
- Fields in open shadow DOM are handled; closed shadow DOM is not reachable.
- Phone numbers are filled as written in the profile (no country-code splitting). Separate day/month/year birthday fields are filled from the birthday date.
- Fields labelled "PIN" (including "PIN code" postal fields used in some countries) are skipped on purpose.
- Chrome does not allow extensions on `chrome://` pages, the Chrome Web Store or other extensions.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: profile picker, fill button and result, profile editor.
- `content/filler.js`: the page script that finds and fills fields (injected only when you ask).
- `js/sensitive.js`: the sensitive-field rules used by the page script and the profile checks.
- `js/profile-core.js`: profile fields, validation and storage.
- `background.js`: right-click item and keyboard shortcut.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none.
- Icons: Editgoo icon; UI glyphs from Lucide (ISC license), inlined as SVG.
