'use strict';
// Editgoo Screenshot popup: hands the chosen mode to the service worker, which captures the tab and opens the editor.
(async () => {
  const buttons = EG.$$('[data-mode]');
  const errorBox = EG.$('#error');
  const tab = await EG.activeTab();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const showError = (text) => {
    errorBox.textContent = text;
    errorBox.hidden = false;
    for (const b of buttons) b.disabled = false;
  };

  if (!tab || !EG.canScript(tab.url)) {
    EG.$('#restricted').hidden = false;
    for (const b of buttons) b.disabled = true;
  }

  try {
    for (const c of await chrome.commands.getAll()) {
      const kbd = EG.$(`[data-kbd="${c.name}"]`);
      if (kbd && c.shortcut) { kbd.textContent = c.shortcut; kbd.hidden = false; }
    }
  } catch { /* shortcuts are optional */ }

  async function run(mode) {
    errorBox.hidden = true;
    for (const b of buttons) b.disabled = true;
    const info = { id: tab.id, windowId: tab.windowId, index: tab.index, width: tab.width, height: tab.height, title: tab.title, url: tab.url };
    const reply = chrome.runtime.sendMessage({ cmd: 'capture', mode, tab: info }).catch((err) => ({ ok: false, error: err.message }));
    // The area overlay answers at once. Visible and full-page captures continue in the background (the badge shows
    // progress), so the popup closes unless an error comes back quickly.
    const res = mode === 'area' ? await reply : await Promise.race([reply, sleep(500)]);
    if (res && !res.ok) return showError(`Could not capture this page: ${res.error}`);
    window.close();
  }

  for (const b of buttons) b.addEventListener('click', () => run(b.dataset.mode));
  EG.$('#shortcuts').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));
})();
