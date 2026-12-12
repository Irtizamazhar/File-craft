'use strict';
/* Video Tools popup: talks to the content script of the current YouTube tab (speed, frame screenshot) and saves the
   options in chrome.storage.local (the content script follows them live). */
const $ = (id) => document.getElementById(id);
const DEFAULTS = { speed: 1, rememberSpeed: true, loop: false, hideComments: false, hideShorts: false, hideRelated: false, hideHome: false, cinema: false, keys: true };
let settings = { ...DEFAULTS };
let tab = null;
let connected = false;
let speed = 1;

const fmt = (v) => `${Math.round(v * 100) / 100}×`;
const send = (msg) => chrome.tabs.sendMessage(tab.id, msg);

function renderSpeed() {
  $('speed-value').textContent = fmt(speed);
  $('speed').value = speed;
  for (const b of document.querySelectorAll('[data-speed]')) b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed));
  $('mute-hint').classList.toggle('warn', speed > 4);
}
function renderToggles() {
  for (const box of document.querySelectorAll('[data-key]')) box.checked = !!settings[box.dataset.key];
  $('remember').checked = !!settings.rememberSpeed;
}

async function setSpeed(value) {
  speed = Math.min(16, Math.max(0.25, Math.round(value * 100) / 100));
  renderSpeed();
  if (connected) {
    try { const res = await send({ type: 'egyt-speed', speed }); if (res) speed = res.speed; } catch { connected = false; }
  } else if (settings.rememberSpeed) {
    await chrome.storage.local.set({ speed });
  }
  renderSpeed();
}

$('slower').addEventListener('click', () => setSpeed(speed - 0.25));
$('faster').addEventListener('click', () => setSpeed(speed + 0.25));
for (const b of document.querySelectorAll('[data-speed]')) b.addEventListener('click', () => setSpeed(Number(b.dataset.speed)));
$('speed').addEventListener('input', () => setSpeed(Number($('speed').value)));
$('remember').addEventListener('change', async () => {
  settings.rememberSpeed = $('remember').checked;
  await chrome.storage.local.set(settings.rememberSpeed ? { rememberSpeed: true, speed } : { rememberSpeed: false });
});
for (const box of document.querySelectorAll('[data-key]')) {
  box.addEventListener('change', () => { settings[box.dataset.key] = box.checked; chrome.storage.local.set({ [box.dataset.key]: box.checked }); });
}
$('screenshot').addEventListener('click', async () => {
  if (!connected) return;
  const btn = $('screenshot');
  btn.disabled = true;
  try {
    const res = await send({ type: 'egyt-screenshot' });
    if (res?.ok) EG.toast(`Saved ${res.name}`, 'ok', 2600);
    else EG.toast(res?.error || 'Could not capture this frame.', 'error', 3200);
  } catch {
    EG.toast('Reload the YouTube tab and try again.', 'error');
  } finally { btn.disabled = false; }
});
$('open-yt').addEventListener('click', () => { chrome.tabs.create({ url: 'https://www.youtube.com/' }); window.close(); });

(async () => {
  settings = { ...DEFAULTS, ...(await chrome.storage.local.get(DEFAULTS)) };
  speed = settings.speed;
  renderToggles();
  tab = await EG.activeTab();
  let status = null;
  // The content script only runs on YouTube, so an answer means this is a YouTube tab.
  if (tab?.id) { try { status = await send({ type: 'egyt-status' }); } catch { status = null; } }
  connected = !!status;
  if (status?.hasVideo) speed = status.speed;
  $('not-yt').hidden = connected;
  document.body.classList.toggle('no-video', !status?.hasVideo);
  renderSpeed();
})();
