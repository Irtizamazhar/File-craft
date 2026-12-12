'use strict';
/* Link Preview popup: settings in chrome.storage.local (enabled, delay, shiftOnly, showImages, excluded), optional
   host access (this site / all websites) and a one-off "preview links on this page now" through activeTab. */
const $ = (id) => document.getElementById(id);
const DEFAULTS = Object.freeze({ enabled: true, delay: 600, shiftOnly: false, showImages: true, excluded: [] });

let tab = null;
let host = ''; // hostname without a leading "www."
let isWeb = false;
let settings = { ...DEFAULTS };

const save = (patch) => { Object.assign(settings, patch); return chrome.storage.local.set(patch); };
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

function renderSettings() {
  $('enabled').checked = settings.enabled;
  document.body.classList.toggle('is-off', !settings.enabled);
  $('delay').value = settings.delay;
  $('delay-out').textContent = seconds(settings.delay);
  $('shift-only').checked = settings.shiftOnly;
  $('show-images').checked = settings.showImages;
  $('delay').disabled = settings.shiftOnly;
  $('how-hint').textContent = settings.shiftOnly
    ? 'Hold Shift while the pointer is on a link. Press Esc to close the card.'
    : `Rest the pointer on a link for ${seconds(settings.delay)}. Press Esc to close the card.`;
  renderExcluded();
}

function renderExcluded() {
  const list = $('off-list');
  const items = [...settings.excluded].sort();
  list.replaceChildren(...(items.length ? items.map((h) => EG.el('div', { class: 'eg-list-item' },
    EG.el('span', { class: 'eg-grow eg-truncate' }, h),
    EG.el('button', { class: 'eg-btn eg-btn-sm eg-btn-ghost', type: 'button', title: `Turn previews back on for ${h}`, onclick: () => setExcluded(h, false) }, 'Turn on'),
  )) : [EG.el('div', { class: 'eg-empty' }, 'Previews are on for every site you allow.')]));
  const off = host && settings.excluded.includes(host);
  const btn = $('toggle-site');
  btn.hidden = !isWeb;
  btn.textContent = off ? `Turn on for ${host}` : `Turn off on ${host}`;
}

async function setExcluded(h, off) {
  const set = new Set(settings.excluded);
  if (off) set.add(h); else set.delete(h);
  await save({ excluded: [...set] });
  renderExcluded();
  EG.toast(off ? `Previews are off on ${h}` : `Previews are on for ${h}`, off ? 'info' : 'ok');
}

async function renderAccess() {
  const all = await SiteAccess.hasAll();
  const site = isWeb ? await SiteAccess.has(tab.url) : false;
  $('access-all').checked = all;
  $('access-site').checked = all || site;
  $('access-site').disabled = all || !isWeb;
  const hint = $('access-hint');
  if (all) hint.textContent = 'Previews work on every website, for links to any site. Links are opened in the background without your cookies.';
  else if (site) hint.textContent = `Previews work on ${host} for links that stay on ${host}. Turn on "all websites" to preview links to other sites.`;
  else hint.textContent = 'To show a preview, the extension opens the link in the background (without your cookies) and reads its title. Chrome asks you first.';
}

// ---- events
$('enabled').addEventListener('change', (e) => { save({ enabled: e.currentTarget.checked }); renderSettings(); });
$('delay').addEventListener('input', (e) => { settings.delay = Number(e.currentTarget.value); $('delay-out').textContent = seconds(settings.delay); });
$('delay').addEventListener('change', (e) => { save({ delay: Number(e.currentTarget.value) }); renderSettings(); });
$('shift-only').addEventListener('change', (e) => { save({ shiftOnly: e.currentTarget.checked }); renderSettings(); });
$('show-images').addEventListener('change', (e) => { save({ showImages: e.currentTarget.checked }); });
$('toggle-site').addEventListener('click', () => { if (host) setExcluded(host, !settings.excluded.includes(host)); });

$('access-site').addEventListener('change', async (e) => {
  const box = e.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.request(tab.url); } catch (err) { console.warn(err); }
    EG.toast(granted ? `Previews are on for ${host}` : 'Permission was not granted.', granted ? 'ok' : 'error');
  } else {
    await SiteAccess.revoke(tab.url);
    EG.toast(`Previews no longer start by themselves on ${host}`);
  }
  renderAccess();
});

$('access-all').addEventListener('change', async (e) => {
  const box = e.currentTarget;
  if (box.checked) {
    let granted = false;
    try { granted = await SiteAccess.requestAll(); } catch (err) { console.warn(err); }
    EG.toast(granted ? 'Previews are on for all websites' : 'Permission was not granted.', granted ? 'ok' : 'error');
  } else {
    await SiteAccess.revokeAll();
    EG.toast('Previews no longer start by themselves on all websites');
  }
  renderAccess();
});

$('run-now').addEventListener('click', async () => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/preview.js'] });
    EG.toast('Previews are on for this tab until it is reloaded', 'ok');
  } catch (err) {
    console.warn('Editgoo: cannot run on this page', err);
    $('restricted').hidden = false;
  }
});

// ---- start
(async () => {
  settings = { ...DEFAULTS, ...(await chrome.storage.local.get(DEFAULTS)) };
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  isWeb = /^https?:/i.test(tab?.url || '');
  if (isWeb) host = new URL(tab.url).hostname.replace(/^www\./, '');
  $('site-host').textContent = host || 'this site';
  if (!isWeb) {
    $('restricted').hidden = false;
    $('run-now').disabled = true;
  }
  renderSettings();
  await renderAccess();
})();
