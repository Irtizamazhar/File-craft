# Show Password – Reveal Hidden Passwords

Show password fields as plain text with one click or a small eye button, then hide them again. Nothing is read or saved.

## Main features
- One click (or the keyboard shortcut Alt+Shift+P) shows every password field on the page as plain text; click again to hide them all.
- A small eye button on each password field lets you show or hide just that field.
- Works in frames of the same site and in password fields inside open shadow DOM.
- "Always on" per site: the eye buttons appear every time you open that site (or on all sites, if you choose).
- Safety options: hide again before a form is sent (on by default), when you leave the field, or after 10 s / 30 s / 1 min.
- The original field state is restored exactly: the extension only switches the field type and marks the fields it changed.

## How to use
1. Open a page with a sign-in form and click the Editgoo icon in the toolbar.
2. Click **Show passwords**. Click **Hide passwords** (or press the shortcut again) to hide them.
3. Use the eye button at the right edge of a password field to show only that field.
4. To get the eye buttons automatically on a site, turn on **Eye buttons always on for …** and accept Chrome's prompt.
5. Change the shortcut at `chrome://extensions/shortcuts` (the popup has a link).

## Permissions
| Permission | Why it is needed |
|---|---|
| `activeTab` | Lets the extension change the current tab only when you click the icon or press the shortcut. |
| `scripting` | Adds the small script that switches password fields between hidden and visible. |
| `storage` | Saves your options (eye buttons, auto-hide) on this device. |
| Optional: access to a site / all sites | Asked only when you turn on "always on", so the eye buttons appear without clicking the icon. You can turn it off at any time. |

Not accessed: the extension never reads the text typed into any field, never reads your saved passwords, and never sees pages unless you click the icon, press the shortcut, or turned on "always on" for that site.

## Privacy
Everything runs on your device. The extension does not read, collect, store or send passwords or any other page content, and it has no analytics or tracking. Only your options are stored, with `chrome.storage.local`. Fields are switched back to hidden before a form is sent (option on by default) and always when you leave the page, so Chrome never treats a password as normal text when the form is submitted.

## Known limitations
- Chrome does not allow extensions on `chrome://` pages, other extensions, or the Chrome Web Store. Local files need "Allow access to file URLs" in `chrome://extensions`.
- Frames from other sites (for example an embedded sign-in from another domain) are only reached when "always on" is turned on for all sites.
- Fields inside closed shadow DOM, and "fake" password fields drawn with CSS on normal text fields, are not detected.
- Some sites show their own eye icon at the same spot; you can turn the Editgoo eye buttons off in the options.
- If a site's script switches the field back by itself, the extension follows what the site does.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `background.js`: keyboard shortcut and "always on" content scripts for the sites you allowed.
- `content/show-password.js`: switches password fields and draws the eye buttons (closed shadow DOM, no page styles touched).
- `js/actions.js`: shared show/hide helper; `js/site-access.js`: Editgoo optional site access helper.
- Third-party libraries: none.
- Icons: Editgoo logo; eye and lock glyphs from Lucide (ISC license).
