/* Editgoo Site Blocker – popup: timer, block list, schedule and timer settings. */
'use strict';
const $ = (id) => document.getElementById(id);
let state = WB.withDefaults({});
let currentSite = '';
const access = new Map();

const ICON = {
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
};
function iconBtn(kind, label, onClick, disabled) {
  const btn = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: label, 'aria-label': label, disabled: !!disabled });
  btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[kind]}</svg>`;
  btn.addEventListener('click', onClick);
  return btn;
}
const save = (patch) => { Object.assign(state, patch); return chrome.storage.local.set(patch); };
const hhmm = (ts) => new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const dayTime = (ts) => `${new Date(ts).toDateString() === new Date().toDateString() ? 'today' : new Date(ts).toLocaleDateString(undefined, { weekday: 'short' })} ${hhmm(ts)}`;

// ------------------------------------------------------------------ timer
const PHASES = { idle: 'Ready to focus', focus: 'Focus session', short: 'Short break', long: 'Long break' };
function renderTimer() {
  const { timer, pomo } = state;
  const now = Date.now();
  const running = timer.phase !== 'idle';
  $('timer-card').dataset.phase = timer.phase;
  $('phase').textContent = timer.phase === 'focus' ? `Focus session ${(timer.count % pomo.longEvery) + 1} of ${pomo.longEvery}` : PHASES[timer.phase];
  $('cycle').textContent = running ? '' : `${pomo.focus} min focus · ${pomo.short} min break`;
  $('clock').textContent = WB.clock(running ? WB.msLeft(timer, now) : pomo.focus * 60000);
  $('start').hidden = running;
  $('skip').hidden = !running;
  $('stop').hidden = !running;
}
async function timer(action) {
  const res = await chrome.runtime.sendMessage({ type: 'timer', action });
  if (res && res.ok) { state.timer = res.timer; render(); } else EG.toast((res && res.error) || 'The timer did not respond', 'error');
}
$('start').addEventListener('click', () => timer('start'));
$('skip').addEventListener('click', () => timer('skip'));
$('stop').addEventListener('click', () => timer('stop'));

// ------------------------------------------------------------------ status + sites
function renderStatus() {
  const now = Date.now();
  const why = WB.reason(state, now);
  const focus = WB.focusActive(state.timer, now);
  const n = state.sites.length;
  const blockable = state.sites.some((s) => access.get(s) !== false);
  $('state').textContent = why && !blockable ? 'Waiting for site access' : why ? 'Blocking is on' : state.enabled ? 'Not blocking right now' : 'Blocking is off';
  let sub = `${n} site${n === 1 ? '' : 's'} · `;
  if (focus) sub += 'blocked until the focus session ends';
  else if (!state.enabled) sub += 'focus sessions still block';
  else if (state.mode === 'always') sub += 'blocked all the time';
  else if (state.mode === 'focus') sub += 'blocked only during focus sessions';
  else if (WB.inSchedule(state.schedule, now)) sub += `on schedule until ${hhmm(WB.scheduleEnd(state.schedule, now))}`;
  else { const next = WB.nextBoundary(state.schedule, now); sub += next ? `schedule starts ${dayTime(next)}` : 'no schedule set'; }
  $('state-sub').textContent = sub;
  $('enabled').checked = state.enabled;
  $('enabled').disabled = focus;
  $('enabled-row').title = focus ? 'Stop the focus session to change this' : 'Block the list outside focus sessions';
}

function renderSites() {
  const focus = WB.focusActive(state.timer);
  $('sites').replaceChildren(...state.sites.map((site) => {
    const ok = access.get(site) !== false;
    return EG.el('div', { class: 'eg-list-item wb-site', dataset: { site } },
      EG.el('span', { class: 'eg-grow eg-truncate', title: site }, site),
      ok ? null : EG.el('button', { class: 'eg-btn eg-btn-sm', type: 'button', title: 'Chrome needs access to this site to show the block page', onclick: () => allow(WB.originsFor(site)) }, 'Needs access · Allow'),
      iconBtn('x', focus ? 'Stop the focus session to remove sites' : `Remove ${site}`, () => save({ sites: state.sites.filter((s) => s !== site) }).then(render), focus));
  }));
  $('sites').hidden = !state.sites.length;
  $('sites-empty').hidden = !!state.sites.length;
  $('locked-note').hidden = !(focus && state.sites.length);
  const missing = state.sites.filter((s) => access.get(s) === false).length;
  $('access-card').hidden = !missing;
  $('access-count').textContent = missing ? `${missing} site${missing === 1 ? '' : 's'} can't be blocked yet.` : '';
  $('block-current').hidden = !currentSite || state.sites.includes(currentSite);
  $('current-site').textContent = currentSite;
}
async function checkAccess() {
  await Promise.all(state.sites.map(async (s) => access.set(s, await chrome.permissions.contains({ origins: WB.originsFor(s) }))));
  renderStatus();
  renderSites();
}
async function allow(origins) {
  const ok = await chrome.permissions.request({ origins }); // first await: keeps the click's user gesture
  if (ok) EG.toast('Access granted', 'ok');
  await checkAccess();
}
/** Ask for access to the site first (needs the click), then save it. */
async function addSite(site) {
  if (state.sites.includes(site)) { EG.toast(`${site} is already blocked`); return; }
  let granted = false;
  try { granted = await chrome.permissions.request({ origins: WB.originsFor(site) }); } catch { /* shown as "Needs access" */ }
  await save({ sites: [...state.sites, site] });
  access.set(site, granted);
  EG.toast(granted ? `${site} is blocked` : `${site} added. Allow access so it can be blocked.`, granted ? 'ok' : 'info', 2600);
  render();
}
$('add-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const site = WB.normalizeSite($('add-input').value);
  if (!site) { EG.toast('Enter a site like youtube.com', 'error'); return; }
  $('add-input').value = '';
  addSite(site);
});
$('block-current').addEventListener('click', () => addSite(currentSite));
$('allow-all').addEventListener('click', () => allow(['<all_urls>']));
$('enabled').addEventListener('change', (e) => save({ enabled: e.target.checked }).then(render));

// ------------------------------------------------------------------ schedule
function renderSchedule() {
  for (const input of document.querySelectorAll('input[name="mode"]')) input.checked = input.value === state.mode;
  $('schedule-box').setAttribute('aria-disabled', String(state.mode !== 'schedule'));
  const days = new Set(state.schedule.days);
  $('days').replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map((d) => EG.el('button', {
    class: 'wb-day', type: 'button', 'aria-pressed': String(days.has(d)), dataset: { day: String(d) },
    onclick: () => { const next = new Set(days); if (next.has(d)) next.delete(d); else next.add(d); saveSchedule({ days: [...next].sort() }); },
  }, WB.DAY_NAMES[d])));
  $('ranges').replaceChildren(...state.schedule.ranges.map((r, i) => {
    const field = (key) => EG.el('input', { class: 'eg-input', type: 'time', value: r[key], 'aria-label': key === 'start' ? 'From' : 'To', dataset: { key }, onchange: (e) => {
      const ranges = state.schedule.ranges.map((x, j) => (j === i ? { ...x, [key]: e.target.value } : x));
      if (!WB.validRange(ranges[i])) { EG.toast('Start and end must be different times', 'error'); renderSchedule(); return; }
      saveSchedule({ ranges });
    } });
    return EG.el('div', { class: 'wb-range' }, field('start'), EG.el('span', { class: 'eg-muted eg-small' }, 'to'), field('end'),
      iconBtn('x', 'Remove time range', () => saveSchedule({ ranges: state.schedule.ranges.filter((_, j) => j !== i) }), state.schedule.ranges.length < 2));
  }));
  const now = Date.now();
  const on = WB.inSchedule(state.schedule, now);
  const next = WB.nextBoundary(state.schedule, now);
  $('schedule-now').textContent = !state.schedule.days.length ? 'Pick at least one day.' : on ? `Blocking now, until ${hhmm(WB.scheduleEnd(state.schedule, now))}.` : next ? `Next block starts ${dayTime(next)}.` : '';
}
function saveSchedule(patch) { return save({ schedule: { ...state.schedule, ...patch } }).then(render); }
for (const input of document.querySelectorAll('input[name="mode"]')) input.addEventListener('change', (e) => save({ mode: e.target.value }).then(render));
$('add-range').addEventListener('click', () => saveSchedule({ ranges: [...state.schedule.ranges, { start: '19:00', end: '21:00' }] }));

// ------------------------------------------------------------------ timer settings
const POMO_INPUTS = { focus: 'pomo-focus', short: 'pomo-short', long: 'pomo-long', longEvery: 'pomo-every' };
function renderPomo() { for (const [key, id] of Object.entries(POMO_INPUTS)) if (document.activeElement !== $(id)) $(id).value = state.pomo[key]; }
for (const [key, id] of Object.entries(POMO_INPUTS)) {
  $(id).addEventListener('change', async () => {
    const pomo = WB.withDefaults({ pomo: { ...state.pomo, [key]: $(id).value } }).pomo;
    await save({ pomo });
    $(id).value = pomo[key];
    render();
  });
}

function render() { renderTimer(); renderStatus(); renderSites(); renderSchedule(); renderPomo(); }

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  state = WB.withDefaults(await chrome.storage.local.get(['sites', 'enabled', 'mode', 'schedule', 'pomo', 'timer']));
  render();
});

(async () => {
  state = WB.withDefaults(await chrome.storage.local.get(['sites', 'enabled', 'mode', 'schedule', 'pomo', 'timer']));
  const tab = await EG.activeTab();
  currentSite = tab && /^https?:/i.test(tab.url || '') ? WB.normalizeSite(tab.url) : '';
  EG.tabs(document.querySelector('.eg-tabs'));
  render();
  await checkAccess();
  setInterval(() => { renderTimer(); }, 1000);
})();
