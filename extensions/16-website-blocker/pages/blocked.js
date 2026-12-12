/* Block page: shows the site, the reason and the time left. During a focus session the only way through is to end it. */
'use strict';
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const site = WB.normalizeSite(params.get('site') || '') || 'This site';
const why = params.get('reason');
let state = WB.withDefaults({});

$('site').textContent = site;
$('reason').textContent = WB.REASONS[why] || WB.REASONS.always;
$('line').textContent = WB.LINES[Math.floor(Math.random() * WB.LINES.length)];
document.title = `${site} is blocked – Editgoo`;
const hhmm = (ts) => new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

function render() {
  const now = Date.now();
  const active = WB.reason(state, now) && state.sites.some((s) => s === site);
  const focus = WB.focusActive(state.timer, now);
  let left = '';
  if (active && focus) left = `${WB.clock(WB.msLeft(state.timer, now))} left in this focus session`;
  else if (active && WB.reason(state, now) === 'schedule') left = `Blocked until ${hhmm(WB.scheduleEnd(state.schedule, now))}`;
  $('left').textContent = left;
  $('left').hidden = !left;
  $('end-focus').hidden = !(active && focus);
  $('end-note').hidden = $('end-focus').hidden;
  // Once the block is over (session stopped, schedule ended, site removed) the site can be opened again.
  $('open-site').hidden = !!active;
  if (!active) {
    $('reason').textContent = 'This site is not blocked any more.';
    $('open-site').href = `${WB.isIp(site) || site === 'localhost' ? 'http' : 'https'}://${site}/`;
    $('open-site').textContent = `Open ${site}`;
  }
}

$('back').addEventListener('click', async () => {
  if (history.length > 1) { history.back(); return; }
  const tab = await chrome.tabs.getCurrent();
  if (tab) chrome.tabs.update(tab.id, { url: 'chrome://newtab/' });
});

// Two clicks: no accidental bypass of a focus session.
let armTimer = 0;
$('end-focus').addEventListener('click', async () => {
  const btn = $('end-focus');
  if (btn.dataset.armed !== '1') {
    btn.dataset.armed = '1';
    btn.textContent = 'Click again to end the session';
    armTimer = setTimeout(() => { btn.dataset.armed = '0'; btn.textContent = 'End focus session'; }, 5000);
    return;
  }
  clearTimeout(armTimer);
  btn.dataset.armed = '0';
  btn.textContent = 'End focus session';
  const res = await chrome.runtime.sendMessage({ type: 'timer', action: 'stop' });
  if (res && res.ok) state.timer = res.timer;
  render();
});

async function load() {
  state = WB.withDefaults(await chrome.storage.local.get(['sites', 'enabled', 'mode', 'schedule', 'pomo', 'timer']));
  render();
}
chrome.storage.onChanged.addListener((_c, area) => { if (area === 'local') load(); });
load();
setInterval(render, 1000);
