'use strict';
/* Dark Mode popup: on/off for this site (works on the current tab through activeTab), brightness and contrast,
   automatic dark mode for one site or all sites (optional host permissions), and the list of saved sites. */
const $ = (id) => document.getElementById(id);
const KEYS = { brightness: 100, contrast: 100, sites: {}, allSites: false };

let tab = null;
let canRun = false;
let isWeb = false;
let host = '';
let hasSite = false;
let hasAll = false;
let page = null; // status reported by the content script
let settings = { ...KEYS };

async function inject() {
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/dark.js'] });
}
async function callPage(method) {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (m) => (window.__egDarkMode ? window.__egDarkMode[m]() : null),
    args: [method],
  });
  return res?.result ?? null;
}
/** Make the page follow the saved settings now (injects the script when needed). */
async function refreshPage() {
  if (!canRun) return;
  try {
    await inject();
    page = await callPage('refresh');
  } catch (err) {
    console.warn('Editgoo Dark Mode: cannot reach this page', err);
    EG.toast('This page cannot be changed. Reload it and try again.', 'error');
  }
}

async function saveSites(mutate) {
  const { sites = {} } = await chrome.storage.local.get('sites');
  mutate(sites);
  settings.sites = sites;
  await chrome.storage.local.set({ sites });
}

function render() {
  const on = !!page?.active;
  $('site-card').classList.toggle('is-on', on);
  $('site-toggle').checked = on;
  $('site-toggle').disabled = !canRun;
  $('site-status').textContent = on ? 'Dark mode is on' : page?.skippedDark ? 'This page is already dark' : 'Dark mode is off';

  const note = $('site-note');
  const force = $('force-on');
  note.hidden = true;
  force.hidden = true;
  if (page?.skippedDark) {
    note.hidden = false;
    force.hidden = false;
    $('site-note-text').textContent = 'This page already uses a dark background, so it was left as it is.';
  } else if (on && isWeb && !hasSite && !hasAll) {
    note.hidden = false;
    $('site-note-text').textContent = `Dark mode is on in this tab. Turn on "Always dark on ${host}" to keep it after the page reloads.`;
  }

  $('brightness').value = settings.brightness;
  $('contrast').value = settings.contrast;
  $('brightness-out').textContent = `${settings.brightness}%`;
  $('contrast-out').textContent = `${settings.contrast}%`;

  $('auto-all').checked = hasAll;
  $('auto-site').checked = hasAll || (hasSite && settings.sites[host] !== 'off');
  $('auto-site').disabled = hasAll || !isWeb;
  const hint = $('auto-hint');
  if (hasAll) hint.textContent = 'Every website opens dark, except sites you turn off and pages that are already dark.';
  else if (hasSite) hint.textContent = `${host} opens dark automatically.`;
  else hint.textContent = 'Without automatic apply, your choice comes back when you open this popup.';
  renderSites();
}

function renderSites() {
  const entries = Object.entries(settings.sites || {}).sort((a, b) => a[0].localeCompare(b[0]));
  $('sites-count').textContent = String(entries.length);
  const list = $('sites-list');
  if (!entries.length) {
    list.replaceChildren(EG.el('div', { class: 'eg-list-item eg-muted' }, 'Sites you turn on or off appear here.'));
    return;
  }
  list.replaceChildren(...entries.map(([site, state]) => EG.el('div', { class: 'eg-list-item' },
    EG.el('span', { class: 'eg-grow eg-truncate', title: site }, site),
    EG.el('span', { class: state === 'on' ? 'eg-badge eg-badge-ok' : 'eg-badge eg-badge-muted' }, state === 'on' ? 'On' : 'Off'),
    EG.el('button', {
      class: 'eg-icon-btn', type: 'button', title: `Forget ${site}`, 'aria-label': `Forget the setting for ${site}`,
      onclick: async () => {
        await saveSites((sites) => { delete sites[site]; });
        if (site === host) await refreshPage();
        render();
      },
    }, '×'))));
}

// ---- this site
async function setSite(state) {
  await saveSites((sites) => { sites[host] = state; });
  await refreshPage();
  render();
}
$('site-toggle').addEventListener('change', (event) => setSite(event.currentTarget.checked ? 'on' : 'off'));
$('force-on').addEventListener('click', () => setSite('on'));

// ---- brightness / contrast (saved; every open tab with dark mode updates live)
let levelQueued = false;
function onLevels() {
  settings.brightness = Number($('brightness').value);
  settings.contrast = Number($('contrast').value);
  $('brightness-out').textContent = `${settings.brightness}%`;
  $('contrast-out').textContent = `${settings.contrast}%`;
  if (levelQueued) return;
  levelQueued = true;
  requestAnimationFrame(() => {
    levelQueued = false;
    chrome.storage.local.set({ brightness: settings.brightness, contrast: settings.contrast });
  });
}
$('brightness').addEventListener('input', onLevels);
$('contrast').addEventListener('input', onLevels);
$('reset-levels').addEventListener('click', () => {
  $('brightness').value = 100;
  $('contrast').value = 100;
  onLevels();
});

// ---- automatic apply
$('auto-site').addEventListener('change', async (event) => {
  const box = event.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.request(tab.url); } catch (err) { console.warn(err); }
    if (!granted) { box.checked = false; EG.toast('Permission was not granted.', 'error'); return; }
    hasSite = true;
    await saveSites((sites) => { sites[host] = 'on'; });
    await refreshPage();
    EG.toast(`${host} will always open dark`, 'ok');
  } else {
    await SiteAccess.revoke(tab.url);
    hasSite = false;
    EG.toast(`Automatic dark mode is off for ${host}`);
  }
  render();
});

$('auto-all').addEventListener('change', async (event) => {
  const box = event.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.requestAll(); } catch (err) { console.warn(err); }
    if (!granted) { box.checked = false; EG.toast('Permission was not granted.', 'error'); return; }
    hasAll = true;
    settings.allSites = true;
    await chrome.storage.local.set({ allSites: true });
    EG.toast('Dark mode is on for all websites', 'ok');
  } else {
    await SiteAccess.revokeAll();
    hasAll = false;
    settings.allSites = false;
    hasSite = isWeb ? await SiteAccess.has(tab.url) : false;
    await chrome.storage.local.set({ allSites: false });
    EG.toast('Dark mode is off for all websites');
  }
  await refreshPage();
  render();
});

// ---- start
(async () => {
  settings = { ...KEYS, ...(await chrome.storage.local.get(KEYS)) };
  tab = await EG.activeTab();
  canRun = !!tab && EG.canScript(tab.url);
  isWeb = canRun && /^https?:/i.test(tab.url);
  hasAll = await SiteAccess.hasAll();
  if (canRun) {
    const u = new URL(tab.url);
    host = u.hostname || u.protocol.replace(':', '');
    $('host').textContent = host;
    $('host').title = host;
    $('auto-host').textContent = host;
    hasSite = isWeb ? await SiteAccess.has(tab.url) : false;
    try {
      page = await callPage('status');
      // Saved "on" for this site but not applied yet (no automatic access): apply it now.
      if (!page?.active && settings.sites[host] === 'on') await refreshPage();
    } catch { canRun = false; }
  }
  if (!canRun) {
    document.body.classList.add('is-restricted');
    $('restricted').hidden = false;
  }
  render();
})();
