'use strict';
// Editgoo Image to Text popup: starts the drag-to-select overlay on the current tab, or opens the OCR page.
(async () => {
  const tab = await EG.activeTab();
  const selectBtn = EG.$('#select');
  const errorBox = EG.$('#error');

  EG.$('#langs').textContent = EGLangs.names(await EG.store.get('langs', ['eng'])).join(' + ');

  if (!tab || !EG.canScript(tab.url)) {
    EG.$('#restricted').hidden = false;
    selectBtn.disabled = true;
  }

  selectBtn.addEventListener('click', async () => {
    selectBtn.disabled = true;
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/area.js'] });
      window.close();
    } catch (err) {
      errorBox.textContent = `Could not open the selection on this page: ${err.message || err}`;
      errorBox.hidden = false;
      selectBtn.disabled = false;
    }
  });

  EG.$('#open').addEventListener('click', async () => {
    await chrome.tabs.create({ url: chrome.runtime.getURL('pages/ocr.html') });
    window.close();
  });
})();
