'use strict';
/* Smooth Scroll popup: auto scroll on the current tab (activeTab), smooth-wheel switches (per site / all sites via
   optional host permissions) and settings in chrome.storage.local. */
const $ = (id) => document.getElementById(id);
const DEFAULTS = { stepSize: 100, animationTime: 400, acceleration: true, autoSpeed: 60, sites: {}, allSites: false };
const SPEEDS = [10, 15, 20, 30, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500, 650, 800, 1000];

let tab = null;
let canRun = false;
let isWeb = false;
let host = '';
let hasSite = false;
let hasAll = false;
let running = false;
let settings = { ...DEFAULTS };

const speedIndex = (v) => { const i = SPEEDS.findIndex((s) => s >= v); return i < 0 ? SPEEDS.length - 1 : i; };

async function inject() {
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/smooth.js'] });
}
async function callPage(method, ...args) {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (m, a) => (window.__egSmoothScroll ? window.__egSmoothScroll[m](...a) : null),
    args: [method, args],
  });
  return res?.result ?? null;
}

function renderAuto() {
  const btn = $('auto-toggle');
  btn.classList.toggle('running', running);
  $('auto-label').textContent = running ? 'Stop auto scroll' : 'Start auto scroll';
  btn.disabled = !canRun;
}

function siteIsOn() {
  const choice = settings.sites?.[host];
  return (choice === true && (hasSite || hasAll)) || (hasAll && choice !== false);
}

function renderSmooth() {
  $('site-on').checked = isWeb && siteIsOn();
  $('site-on').disabled = !isWeb || !canRun;
  $('all-on').checked = hasAll;
  $('step').value = settings.stepSize;
  $('anim').value = settings.animationTime;
  $('accel').checked = !!settings.acceleration;
  $('step-out').textContent = `${settings.stepSize} px`;
  $('anim-out').textContent = `${settings.animationTime} ms`;
  const hint = $('smooth-hint');
  if (!isWeb) hint.textContent = 'Smooth scrolling can be turned on for http and https websites.';
  else if (siteIsOn()) hint.textContent = `Smooth scrolling is on for ${host}. Touchpads keep the browser's own scrolling.`;
  else hint.textContent = "Works with mouse wheels. Touchpads keep the browser's own scrolling.";

  const off = Object.entries(settings.sites || {}).filter(([, v]) => v === false).map(([k]) => k).sort();
  $('exceptions-wrap').hidden = !hasAll || !off.length;
  $('exc-count').textContent = String(off.length);
  $('exceptions').replaceChildren(...off.map((site) => EG.el('div', { class: 'eg-list-item' },
    EG.el('span', { class: 'eg-grow eg-truncate', title: site }, site),
    EG.el('button', {
      class: 'eg-btn eg-btn-sm eg-btn-ghost', type: 'button', 'aria-label': `Turn smooth scrolling back on for ${site}`,
      onclick: async () => { await saveSites((sites) => { delete sites[site]; }); renderSmooth(); },
    }, 'Turn on'))));
}

async function saveSites(mutate) {
  const { sites = {} } = await chrome.storage.local.get('sites');
  mutate(sites);
  settings.sites = sites;
  await chrome.storage.local.set({ sites });
}

// ---- auto scroll
$('auto-toggle').addEventListener('click', async () => {
  if (!canRun) return;
  try {
    await inject();
    const res = running ? await callPage('stopAuto') : await callPage('startAuto', settings.autoSpeed);
    running = !!res?.auto?.running;
    renderAuto();
  } catch (err) {
    console.warn('Editgoo: cannot scroll this page', err);
    EG.toast('This page cannot be scrolled by extensions. Reload it and try again.', 'error');
  }
});

const saveSpeed = EG.debounce((v) => chrome.storage.local.set({ autoSpeed: v }), 200);
$('speed').addEventListener('input', () => {
  settings.autoSpeed = SPEEDS[Number($('speed').value)];
  $('speed-out').textContent = `${settings.autoSpeed} px/s`;
  saveSpeed(settings.autoSpeed);
  if (running && canRun) callPage('setSpeed', settings.autoSpeed).catch(() => {});
});

// ---- smooth scrolling switches
$('site-on').addEventListener('change', async (event) => {
  const box = event.currentTarget;
  const want = box.checked;
  if (want && !hasSite && !hasAll) {
    let granted = false;
    try { granted = await SiteAccess.request(tab.url); } catch (err) { console.warn(err); }
    if (!granted) { box.checked = false; EG.toast('Permission was not granted.', 'error'); return; }
    hasSite = true;
  }
  await saveSites((sites) => {
    if (!want) sites[host] = false;
    else if (hasAll) delete sites[host];
    else sites[host] = true;
  });
  if (want && canRun) await inject().catch(() => {});
  EG.toast(want ? `Smooth scrolling is on for ${host}` : `Smooth scrolling is off for ${host}`, want ? 'ok' : 'info');
  renderSmooth();
});

$('all-on').addEventListener('change', async (event) => {
  const box = event.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.requestAll(); } catch (err) { console.warn(err); }
    if (!granted) { box.checked = false; EG.toast('Permission was not granted.', 'error'); return; }
    hasAll = true;
    await chrome.storage.local.set({ allSites: true });
    if (canRun) await inject().catch(() => {});
    EG.toast('Smooth scrolling is on for all websites', 'ok');
  } else {
    await SiteAccess.revokeAll();
    hasAll = false;
    hasSite = isWeb ? await SiteAccess.has(tab.url) : false;
    await chrome.storage.local.set({ allSites: false });
    EG.toast('Smooth scrolling is off for all websites');
  }
  renderSmooth();
});

const saveSetting = EG.debounce((patch) => chrome.storage.local.set(patch), 150);
$('step').addEventListener('input', () => {
  settings.stepSize = Number($('step').value);
  $('step-out').textContent = `${settings.stepSize} px`;
  saveSetting({ stepSize: settings.stepSize, animationTime: settings.animationTime });
});
$('anim').addEventListener('input', () => {
  settings.animationTime = Number($('anim').value);
  $('anim-out').textContent = `${settings.animationTime} ms`;
  saveSetting({ stepSize: settings.stepSize, animationTime: settings.animationTime });
});
$('accel').addEventListener('change', () => {
  settings.acceleration = $('accel').checked;
  chrome.storage.local.set({ acceleration: settings.acceleration });
});

// ---- start
(async () => {
  settings = { ...DEFAULTS, ...(await chrome.storage.local.get(DEFAULTS)) };
  $('speed').value = speedIndex(settings.autoSpeed);
  $('speed-out').textContent = `${SPEEDS[speedIndex(settings.autoSpeed)]} px/s`;
  try {
    const command = (await chrome.commands.getAll()).find((c) => c.name === 'toggle-auto-scroll');
    $('shortcut').textContent = command?.shortcut || 'No shortcut';
  } catch { /* commands API unavailable */ }

  tab = await EG.activeTab();
  canRun = !!tab && EG.canScript(tab.url);
  isWeb = canRun && /^https?:/i.test(tab.url);
  if (canRun) {
    const u = new URL(tab.url);
    host = u.hostname || u.protocol.replace(':', '');
    $('site-host').textContent = host;
    try {
      const status = await callPage('status');
      running = !!status?.auto?.running;
      if (running && status.auto.speed) {
        $('speed').value = speedIndex(status.auto.speed);
        $('speed-out').textContent = `${status.auto.speed} px/s`;
      }
    } catch { canRun = false; isWeb = false; }
  }
  if (!canRun) {
    document.body.classList.add('is-restricted');
    $('restricted').hidden = false;
  }
  hasAll = await SiteAccess.hasAll();
  hasSite = isWeb ? await SiteAccess.has(tab.url) : false;
  renderAuto();
  renderSmooth();
})();
