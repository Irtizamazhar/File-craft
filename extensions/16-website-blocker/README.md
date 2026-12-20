# Website Blocker & Focus Timer – Pomodoro

Website blocker with a schedule and Pomodoro focus timer. Block distracting sites and see a calm block page instead.

## Main features
- Block any list of sites (each entry also covers its subdomains, so `youtube.com` blocks `m.youtube.com`). Add the site you are on with one click.
- Three modes: block **always**, **on a schedule** (days of the week plus one or more time ranges, including overnight ranges like 22:00–06:00) or **only during focus sessions**.
- Pomodoro timer: 25-minute focus, 5-minute short break and a 15-minute long break after every 4 sessions (all adjustable). The toolbar icon shows the minutes left and a notification appears when each focus session or break starts.
- A focus session always blocks the list, whatever the mode. During a session the list and the on/off switch are locked; the only way through is to stop the timer.
- Branded block page: shows the site, why it is blocked, the time left (focus session or schedule), a motivational line, a **Go back** button and, during a focus session, **End focus session** (needs a second click to confirm). Once the block is over, it offers a link to open the site.

## How to use
1. Click the Editgoo icon, type a site (for example `youtube.com`) and press **Add**, or press **Block &lt;this site&gt;**. Accept Chrome's prompt so the extension may show its block page on that site.
2. In **When**, choose Always, On a schedule (pick days and times) or Only during focus sessions.
3. Press **Start focus** to begin a Pomodoro session. Use **Skip** to jump to the next phase or **Stop** to end the timer.
4. In **Timer**, change the length of focus sessions and breaks.

## Permissions
| Permission | Why it is needed |
|---|---|
| `declarativeNetRequestWithHostAccess` | Lets Chrome replace page loads of the listed sites with the block page. It only works on sites you allowed (below) and never reads page content. |
| Optional host access (asked per site, or "Allow on all sites" once) | Chrome only lets an extension redirect a site to its block page if it may access that site. It is asked when you add a site and covers that site and its subdomains. |
| `storage` | Saves your list, schedule, timer settings and the running timer on this device. |
| `alarms` | Ends focus sessions and breaks on time and checks the schedule every minute. |
| `notifications` | Tells you when a focus session or break starts. |
| Host access to `https://www.editgoo.com/*` | Asks Editgoo whether you are signed in and have activated this extension. It is not used to read or change the website. |

Not accessed: page content, history, cookies and passwords. The extension does not see which sites you visit; Chrome applies the block rules itself.

## Privacy
Everything runs on your device. The extension does not sell data and sends nothing except the account check below, and it has no analytics or tracking. Only your list, schedule, timer settings and timer state are stored with `chrome.storage.local`.

**Editgoo account check.** This extension is free and needs a free Editgoo account. To see whether you are signed in and have activated it, it asks `https://www.editgoo.com/api/extensions/status` when you open or use it and about every 30 minutes while Chrome is running. The request contains the name of this extension and your browser's Editgoo sign-in cookie. Editgoo stores which extensions you activated and the days on which you used each one. It does not receive the pages you visit, their content or anything you enter. If Editgoo cannot be reached, the last confirmed sign-in counts for 7 days. When you sign out, the extension stops; pages that were already open may keep their changes until you reload them. See the [Editgoo Privacy Policy](https://www.editgoo.com/privacy).

## Known limitations
- A site can only be blocked after you allow access to it (or to all sites). Sites without access are marked **Needs access** in the list.
- Blocking works on whole page loads. A site that is already open stays open until it is reloaded or you navigate within it in a way that loads a new page; single-page apps that change pages without reloading are blocked at their next full load.
- The block page cannot know the exact address you opened, so **Open the site** goes to the site's home page.
- Schedule changes are applied within a minute. If Chrome is closed when a focus session ends, the session is ended when Chrome starts again.
- Incognito windows are only covered if you allow the extension in incognito in Chrome's extension settings.
- The blocker is a tool for self-control, not parental control: anyone can turn it off or remove the extension in Chrome's settings.

## Files and libraries
- `background.js`: block rules, schedule checks, Pomodoro timer, badge and notifications.
- `js/blocker.js`: site names, schedule and timer logic (no network or page access).
- `popup.html`, `popup.css`, `popup.js`: timer, block list, schedule and timer settings.
- `pages/blocked.html`, `pages/blocked.css`, `pages/blocked.js`: the block page.
- Third-party libraries: none.
- Icons: Editgoo logo; UI glyphs from Lucide (ISC license).
