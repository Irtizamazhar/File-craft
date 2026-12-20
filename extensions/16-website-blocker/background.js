/* Editgoo Website Blocker – service worker: block rules, schedule checks and the Pomodoro timer. */
'use strict';
importScripts('ui/account.js'); // first: it guards the listeners added below
importScripts('js/blocker.js');
const KEYS = ['sites', 'enabled', 'mode', 'schedule', 'pomo', 'timer'];
const load = async () => WB.withDefaults(await chrome.storage.local.get(KEYS));

async function updateBadge(state, now) {
  const { timer } = state;
  if (timer.phase === 'idle') {
    await chrome.action.setBadgeText({ text: '' });
    await chrome.action.setTitle({ title: 'Editgoo Site Blocker' });
    return;
  }
  const left = WB.minutesLeft(timer, now);
  await chrome.action.setBadgeText({ text: String(left) });
  await chrome.action.setBadgeBackgroundColor({ color: timer.phase === 'focus' ? '#d52e43' : '#16813b' });
  await chrome.action.setTitle({ title: `Editgoo Site Blocker – ${timer.phase === 'focus' ? 'focus' : 'break'}: ${left} min left` });
}

/** Rebuild the redirect rules for the current reason (always / schedule / focus) and plan the next schedule check. */
async function applyNow(now = Date.now()) {
  const state = await load();
  const why = WB.reason(state, now);
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules: why ? WB.toRules(state.sites, why) : [],
  });
  const next = state.enabled && state.mode === 'schedule' ? WB.nextBoundary(state.schedule, now) : null;
  if (next) await chrome.alarms.create('boundary', { when: next + 500 });
  else await chrome.alarms.clear('boundary');
  await updateBadge(state, now);
  return why;
}
let chain = Promise.resolve();
function apply(now) {
  const run = chain.then(() => applyNow(now));
  chain = run.catch((err) => console.warn('Editgoo Site Blocker:', err && err.message));
  return run;
}

const PHASE_TEXT = {
  focus: (p) => ['Focus time', `${p.focus} minutes. Your blocked sites stay blocked until the session ends.`],
  short: (p) => ['Short break', `Take ${p.short} minutes. Stand up, stretch, drink some water.`],
  long: (p) => ['Long break', `Well done! Take ${p.long} minutes before the next round.`],
};
function notify(timer, pomo) {
  const text = PHASE_TEXT[timer.phase];
  if (!text) return;
  const [title, message] = text(pomo);
  chrome.notifications.create(`pomodoro-${Date.now()}`, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title, message, priority: 1 }, () => void chrome.runtime.lastError);
}

/** start | skip | stop | advance (the alarm). The timer only changes here, so alarms and rules stay in step. */
async function timerAction(action, now = Date.now()) {
  const state = await load();
  let timer = state.timer;
  if (action === 'start') timer = WB.startFocus(timer, state.pomo, now);
  else if (action === 'skip' || action === 'advance') timer = WB.advance(timer, state.pomo, now);
  else if (action === 'stop') timer = WB.idle();
  else throw new Error(`Unknown timer action ${action}`);
  await chrome.storage.local.set({ timer });
  if (timer.phase === 'idle') await chrome.alarms.clear('pomodoro');
  else await chrome.alarms.create('pomodoro', { when: timer.endsAt });
  if (action === 'advance' || action === 'start') notify(timer, state.pomo);
  await apply(now);
  return timer;
}

async function onAlarm(alarm) {
  if (alarm.name === 'pomodoro') return timerAction('advance');
  return apply();
}
async function startUp() {
  const state = await load();
  // A session that ended while Chrome was closed is over: do not keep blocking for it.
  if (state.timer.phase !== 'idle' && state.timer.endsAt <= Date.now()) await chrome.storage.local.set({ timer: WB.idle() });
  await chrome.alarms.create('tick', { periodInMinutes: 1 });
  return apply();
}

chrome.runtime.onInstalled.addListener(startUp);
chrome.runtime.onStartup.addListener(startUp);
chrome.alarms.onAlarm.addListener(onAlarm);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.sites || changes.enabled || changes.mode || changes.schedule)) apply();
});
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'timer') {
    timerAction(msg.action).then((timer) => sendResponse({ ok: true, timer }), (err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
  return false;
});
self.apply = apply; // for tests
self.timerAction = timerAction;
self.onAlarm = onAlarm;
