/* Editgoo Show Password – popup. No inline scripts (MV3 CSP). */
'use strict';
const $ = (id) => document.getElementById(id);
const DEFAULTS = { eyeButtons: true, hideOnSubmit: true, hideOnBlur: false, hideAfter: 0 };
let tab = null;
let settings = { ...DEFAULTS };
let allSites = false;

function restricted(message) {
  $('restricted').textContent = message;
  $('restricted').hidden = false;
  $('toggle').disabled = true;
  $('count-title').textContent = 'Not available on this page';
  $('count-sub').textContent = 'Open a normal web page with a login form.';
  $('site-section').hidden = true;
}

function render(counts) {
  const { total, shown } = counts;
  const title = $('count-title');
  const sub = $('count-sub');
  if (!total) {
    title.textContent = 'No password fields found';
    sub.textContent = 'Open a sign-in form, then try again.';
  } else {
    title.textContent = `${total} password field${total === 1 ? '' : 's'} on this page`;
    sub.textContent = shown ? `${shown} shown as plain text` : 'All hidden';
  }
  $('toggle').disabled = !total;
  $('toggle-label').textContent = shown ? 'Hide passwords' : 'Show passwords';
  $('toggle').classList.toggle('eg-btn-primary', !shown);
  $('toggle').classList.toggle('eg-btn-dark', !!shown);
}

// ------------------------------------------------------------------ settings
async function loadSettings() {
  const data = await chrome.storage.local.get('settings');
  settings = { ...DEFAULTS, ...(data.settings || {}) };
  for (const key of ['eyeButtons', 'hideOnSubmit', 'hideOnBlur']) $(`opt-${key}`).checked = !!settings[key];
  $('opt-hideAfter').value = String(settings.hideAfter || 0);
}

function saveSettings() {
  settings = {
    eyeButtons: $('opt-eyeButtons').checked,
    hideOnSubmit: $('opt-hideOnSubmit').checked,
    hideOnBlur: $('opt-hideOnBlur').checked,
    hideAfter: Number($('opt-hideAfter').value) || 0,
  };
  return chrome.storage.local.set({ settings });
}
for (const id of ['opt-eyeButtons', 'opt-hideOnSubmit', 'opt-hideOnBlur', 'opt-hideAfter']) {
  $(id).addEventListener('change', async () => { await saveSettings(); EG.toast('Saved', 'ok', 1200); });
}

// ------------------------------------------------------------------ shortcut
async function showShortcut() {
  const commands = await chrome.commands.getAll();
  const cmd = commands.find((c) => c.name === 'toggle-passwords');
  const keys = cmd && cmd.shortcut ? cmd.shortcut.split('+') : [];
  const out = $('shortcut');
  out.textContent = '';
  if (!keys.length) { out.textContent = 'not set'; $('change-shortcut').textContent = 'Set one'; return; }
  keys.forEach((key, i) => {
    if (i) out.append('+');
    out.append(EG.el('span', { class: 'eg-kbd' }, key));
  });
}
$('change-shortcut').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

// ------------------------------------------------------------------ this site / all sites
async function refreshSite() {
  const isHttp = /^https?:/i.test(tab.url);
  $('site-section').hidden = !isHttp;
  if (!isHttp) return;
  const host = EG.hostname(tab.url);
  $('site-host').textContent = host;
  $('site-host').title = host;
  allSites = await SiteAccess.hasAll();
  const site = allSites || await SiteAccess.has(tab.url);
  const box = $('site-always');
  box.checked = site;
  box.disabled = allSites;
  $('all-sites').textContent = allSites ? 'Turn off on all sites' : 'Turn on for all sites';
  $('site-hint').textContent = allSites
    ? 'Eye buttons are added on every site you open.'
    : site
      ? `Eye buttons appear every time you open ${host}.`
      : 'Chrome will ask you to allow access to this site only.';
}

$('site-always').addEventListener('change', async (event) => {
  const url = tab.url;
  if (event.target.checked) {
    const granted = await SiteAccess.request(url); // first await: Chrome needs the click
    if (!granted) event.target.checked = false;
    else EG.toast('Always on for this site', 'ok');
  } else {
    await SiteAccess.revoke(url);
    EG.toast('Turned off for this site');
  }
  refreshSite();
});

$('all-sites').addEventListener('click', async () => {
  if (allSites) {
    await SiteAccess.revokeAll();
    EG.toast('Turned off on all sites');
  } else {
    const granted = await SiteAccess.requestAll(); // first await
    if (granted) EG.toast('Eye buttons on all sites', 'ok');
  }
  refreshSite();
});

// ------------------------------------------------------------------ main action
$('toggle').addEventListener('click', async () => {
  $('toggle').disabled = true;
  try {
    render(await ShowPassword.toggle(tab.id));
  } catch {
    EG.toast('Could not change this page. Reload it and try again.', 'error', 3000);
    $('toggle').disabled = false;
  }
});

async function init() {
  await Promise.all([loadSettings(), showShortcut()]);
  tab = await EG.activeTab();
  if (!tab || !EG.canScript(tab.url)) {
    restricted('Chrome does not let extensions work on this page (browser pages, the Web Store and other extensions).');
    return;
  }
  refreshSite();
  try {
    await ShowPassword.inject(tab.id);
    render(await ShowPassword.run(tab.id, 'refresh'));
  } catch {
    restricted(/^file:/i.test(tab.url)
      ? 'To use it on files on your computer, turn on "Allow access to file URLs" for this extension in chrome://extensions.'
      : 'This page cannot be changed by extensions. Reload it and try again.');
  }
}
init();
