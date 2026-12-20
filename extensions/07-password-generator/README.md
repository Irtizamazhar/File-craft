# Password Generator – Strong & Secure Passwords

Password generator that creates strong, random passwords on your device, with length options and a strength meter.

## Main features
- Generates a new random password every time you open the popup or press the refresh button.
- Length from 4 to 128 characters (slider or number field).
- Choose uppercase letters, lowercase letters, numbers and symbols; edit the symbol list if a site rejects some symbols.
- "Include at least one of each type" and "Avoid look-alike characters" (`I l 1 | O 0 o`) options.
- Strength meter based on the real entropy of the generator (in bits), the average time to guess it by brute force, and tips when the settings are weak.
- One-click copy with a "Copied" confirmation.
- Digits and symbols are shown in colour so the password is easier to read.

## How to use
1. Click the Editgoo Passwords icon in the toolbar. A new password is ready.
2. Adjust the length and the character types. The password and the strength meter update at once.
3. Click **Copy password** and paste it into the sign-up or change-password form.
4. Click the refresh button for another password.

## Permissions
| Permission | Why it is needed |
|---|---|
| `storage` | Remembers your settings (length, character types, options) on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension cannot read or change any web page, does not see your browsing, and has no access to your saved passwords.

## Privacy
Passwords are created on your device with the browser's cryptographic random number generator (`crypto.getRandomValues`, with rejection sampling so every character is equally likely). Generated passwords are never saved, logged or sent anywhere: only your settings are stored with `chrome.storage.local`. The extension makes no network requests except the account check below and has no analytics or tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- The extension does not fill passwords into pages and does not store them; use your browser's or a dedicated password manager to save them.
- The copied password stays on your clipboard until you copy something else.
- The strength meter rates the generator's randomness. It is not a checker for passwords you made up yourself.
- No passphrase (word list) mode: we did not bundle a word list.
- The guessing-time estimate assumes an offline attack at 10 billion guesses per second; real attacks can be faster or slower.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `js/password.js`: password generation, entropy and strength logic (no DOM, no network).
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit.
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
