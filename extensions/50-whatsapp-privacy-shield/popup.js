'use strict';
/* WhatsApp Privacy Shield popup: privacy mode switch, categories, blur strength and reveal mode. Settings live in
   chrome.storage.local; the content script on web.whatsapp.com follows them live. */
const $ = (id) => document.getElementById(id);
const DEFAULTS = { enabled: true, messages: true, names: true, avatars: true, media: true, previews: true, blur: 8, reveal: 'hover' };
let settings = { ...DEFAULTS };

function render() {
  $('enabled').checked = !!settings.enabled;
  $('master-card').classList.toggle('is-on', !!settings.enabled);
  document.body.classList.toggle('is-off', !settings.enabled);
  $('master-sub').firstChild.textContent = settings.enabled ? 'On · ' : 'Off · ';
  for (const box of document.querySelectorAll('[data-cat]')) box.checked = !!settings[box.dataset.cat];
  $('blur').value = settings.blur;
  $('blur-out').textContent = `${settings.blur} px`;
  for (const b of document.querySelectorAll('[data-reveal]')) {
    b.setAttribute('aria-selected', String(b.dataset.reveal === settings.reveal));
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(b.dataset.reveal === settings.reveal));
  }
}

function save(patch) {
  Object.assign(settings, patch);
  render();
  return chrome.storage.local.set(patch);
}

$('enabled').addEventListener('change', () => save({ enabled: $('enabled').checked }));
for (const box of document.querySelectorAll('[data-cat]')) box.addEventListener('change', () => save({ [box.dataset.cat]: box.checked }));
let blurQueued = false;
$('blur').addEventListener('input', () => {
  settings.blur = Number($('blur').value);
  $('blur-out').textContent = `${settings.blur} px`;
  if (blurQueued) return;
  blurQueued = true;
  requestAnimationFrame(() => { blurQueued = false; chrome.storage.local.set({ blur: settings.blur }); });
});
for (const b of document.querySelectorAll('[data-reveal]')) b.addEventListener('click', () => save({ reveal: b.dataset.reveal }));
$('open-wa').addEventListener('click', () => { chrome.tabs.create({ url: 'https://web.whatsapp.com/' }); window.close(); });

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const [key, { newValue }] of Object.entries(changes)) if (key in DEFAULTS) settings[key] = newValue ?? DEFAULTS[key];
  render();
});

(async () => {
  settings = { ...DEFAULTS, ...(await chrome.storage.local.get(DEFAULTS)) };
  render();
  try {
    const command = (await chrome.commands.getAll()).find((c) => c.name === 'toggle-privacy');
    $('shortcut').textContent = command?.shortcut || 'no shortcut';
  } catch { /* ignore */ }
  // The URL of a tab is visible only for web.whatsapp.com (our only host permission).
  const tab = await EG.activeTab();
  const onWa = /^https:\/\/web\.whatsapp\.com\//.test(tab?.url || '');
  $('not-wa').hidden = onWa;
})();
