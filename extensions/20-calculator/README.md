# Calculator – Scientific & Unit Converter

Scientific calculator with a percentage calculator, a unit converter and calculation history, right in your toolbar.

## Main features
- **Calculator:** type with the keyboard or click the keys. `+ − × ÷ ^ ( )`, square root `√`, factorial `!`, percent `%`, `sin cos tan` and their inverses in degrees or radians, `ln`, `log`, `eˣ`, `10ˣ`, `|x|`, `π`, `e`, scientific notation (`2E3` = 2000) and `Ans` (the last answer).
- Live preview of the result while you type, clear error messages (for example "Cannot divide by zero"), and missing closing brackets are added for you.
- Results are shown with up to 12 significant digits, so `0.1 + 0.2` shows `0.3`.
- Implied multiplication: `2π`, `3(4+1)` and `2√9` work as you would write them.
- Memory keys: MC, MR, M+, M−.
- **Percent:** X% of Y, X is what percent of Y, percentage change from X to Y, and Y plus or minus X%. In the calculator, `200 + 15%` gives 230 and `200 × 15%` gives 30.
- **Unit converter:** length, mass, temperature, volume, area, speed, time, data (decimal and binary units), pressure and energy, with a list of the value in every unit of the category.
- **History:** the last 50 calculations; click one to use it again, copy a result, or clear the list.

## How to use
1. Click the Editgoo Calculator icon in the toolbar. The expression field is ready for typing.
2. Type an expression such as `2(3+4)^2` or `sin(30)` and press Enter (or `=`). After a result, typing an operator continues from `Ans`; typing a number starts a new calculation.
3. Switch between DEG and RAD for trigonometry.
4. Use the Percent, Units and History tabs for the other tools. Click a result to copy it.

## Permissions
| Permission | Why it is needed |
|---|---|
| `storage` | Saves your calculation history, memory, angle mode and unit choices on this device. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

The extension cannot read or change web pages and does not see your browsing.

## Privacy
All calculations run on your device inside the popup. The calculator uses its own expression parser (no `eval`). History and settings are stored with `chrome.storage.local` and never leave your computer. No network requests except the account check below, no analytics, no tracking.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension asks you to sign in again. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- Real numbers only: no complex numbers, matrices, graphs or equation solving.
- Factorial works for whole numbers from 0 to 170 (larger results are beyond the number range).
- Numbers use standard double precision (about 15–16 digits); results are rounded to 12 significant digits for display.
- Pressing Esc closes the popup (a Chrome rule); use AC to clear the field.
- US and UK volume units differ: both are listed (for example "Gallon (US)" and "Gallon (UK)"). Month and year in the time converter are averages.

## Files and libraries
- `popup.html`, `popup.css`, `popup.js`: toolbar popup.
- `js/calc-engine.js`: tokenizer, Pratt parser and evaluator, number formatting, percentage formulas.
- `js/units.js`: unit definitions and conversion.
- `ui/brand.css`, `ui/ui.js`, `ui/editgoo-logo.png`: shared Editgoo UI kit.
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
