# WhatsApp Privacy Shield – Blur Chats & Media

Privacy shield for WhatsApp Web: blur chat messages, names, profile photos and media on your screen, and reveal them on hover.

Editgoo WhatsApp Privacy Shield is an independent tool. It is not affiliated with, endorsed by or sponsored by WhatsApp or Meta. "WhatsApp" is used only to say which website the extension works on.

## Main features
- **Blur chat messages** in the open conversation.
- **Blur contact and group names** in the chat list and the chat header.
- **Blur profile photos**.
- **Blur media**: photos, videos, stickers, GIFs and link previews.
- **Blur last-message previews** in the chat list.
- **Reveal on hover** (default) or **reveal on click** (the first click only reveals the item; it blurs again when the pointer leaves). You can also choose "Never".
- **One-click privacy mode**: a single switch in the popup, or the keyboard shortcut **Alt+Shift+P**. The toolbar badge shows OFF while privacy mode is off.
- **Adjustable blur strength** (2 to 20 px).
- Settings are stored only on your device.

## How to use
1. Open WhatsApp Web (`https://web.whatsapp.com`) and sign in as usual.
2. Privacy mode is on by default: messages, names, photos, media and previews are blurred.
3. Click the Editgoo Privacy Shield icon to choose what to blur, the blur strength and how to reveal items.
4. Press **Alt+Shift+P** to turn privacy mode on or off quickly (you can change the shortcut at `chrome://extensions/shortcuts`).

## Permissions
| Permission | Why it is needed |
|---|---|
| Host access to `https://web.whatsapp.com/*` | Adds the blur styles to WhatsApp Web. The extension does not change any other website. |
| `storage` | Saves your settings (which items to blur, blur strength, reveal mode) on this device. |
| Keyboard shortcut (`commands` manifest key, not a permission) | Alt+Shift+P turns privacy mode on or off. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |
| `alarms` | Repeats the account check about every 30 minutes, so the extension stops after you sign out. |

## Privacy
- The extension works only through local page styling on WhatsApp Web. It never reads, stores, copies or sends your messages, contact names, photos, media or any other content of your chats.
- There are no analytics or tracking, and nothing is sent except the account check below. Only your settings are stored, locally with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## What it does NOT do
- It does **not** hide your online status, "last seen", typing indicator or read receipts. Those are handled by WhatsApp's servers and can only be changed in WhatsApp's own privacy settings.
- It does not change what other people see, and it does not protect against screenshots or screen recording by other software.
- It does not lock WhatsApp Web; anyone at your computer can turn privacy mode off.

## Known limitations
- WhatsApp Web changes its page layout from time to time. After an update some items may temporarily stop blurring until the extension is updated (all selectors are kept in one file, `content/selectors.js`).
- Blurring is visual only. Text that is blurred can still be selected and copied by someone using your computer.
- Tested on a local mock page that copies WhatsApp Web's structure; the real WhatsApp Web needs a signed-in account and could not be tested automatically.
- Notifications shown by Chrome or Windows for new messages are not blurred (turn off message previews in WhatsApp's notification settings).

## Files and libraries
- `content/selectors.js`: the list of WhatsApp Web selectors for each category.
- `content/shield.js`: adds the blur styles and the reveal behaviour.
- `background.js`: keyboard shortcut and the OFF badge.
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `ui/`: Editgoo brand styles, UI helpers and logo.
- Third-party libraries: none. Icons: Editgoo logo; the eye-off glyph is from Lucide (ISC license).
