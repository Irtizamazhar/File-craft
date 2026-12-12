'use strict';
// Popup logic. No inline scripts or inline event handlers (Manifest V3 CSP blocks them).
document.getElementById('go').addEventListener('click', async () => {
  const tab = await EG.activeTab();
  if (!tab || !EG.canScript(tab.url)) {
    EG.toast('Chrome does not allow extensions on this page.', 'error');
    return;
  }
  EG.toast('Done', 'ok');
});
