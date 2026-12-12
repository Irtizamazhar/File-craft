/* Editgoo Show Password – shared by the popup and the service worker.
   Injects the content script into every frame of a tab that Chrome lets us access (activeTab or a granted site)
   and runs one action there. Results only contain counts, never field contents. */
(() => {
  'use strict';
  const FILE = 'content/show-password.js';

  async function inject(tabId) {
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: [FILE] });
  }

  /** action: 'refresh' | 'showAll' | 'hideAll'. Returns { total, shown } summed over all frames. */
  async function run(tabId, action) {
    const results = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: (name) => (window.__egShowPassword ? window.__egShowPassword[name]() : null),
      args: [action],
    });
    return results.reduce((sum, r) => {
      if (r && r.result) { sum.total += r.result.total || 0; sum.shown += r.result.shown || 0; }
      return sum;
    }, { total: 0, shown: 0 });
  }

  /** Show all passwords, or hide them all if any is shown. */
  async function toggle(tabId) {
    await inject(tabId);
    const now = await run(tabId, 'refresh');
    return run(tabId, now.shown > 0 ? 'hideAll' : 'showAll');
  }

  (typeof self !== 'undefined' ? self : window).ShowPassword = { inject, run, toggle };
})();
