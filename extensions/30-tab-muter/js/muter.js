/* Editgoo Tab Muter: settings and tab sound helpers shared by the popup and the service worker.
   Classic script: defines self.Muter. */
(() => {
  'use strict';

  const DEFAULTS = Object.freeze({
    autoMute: false,  // mute every newly opened tab
    allowList: [],    // sites (host names) that are never auto-muted, e.g. ["music.example.com", "example.org"]
    badge: true,      // show the number of tabs playing sound on the toolbar icon
  });

  async function getSettings() {
    const { settings } = await chrome.storage.local.get('settings');
    return { ...DEFAULTS, ...(settings || {}) };
  }

  async function saveSettings(patch) {
    const next = { ...(await getSettings()), ...patch };
    await chrome.storage.local.set({ settings: next });
    return next;
  }

  /** "www.Example.com:8080" or "https://example.com/x" → "example.com". Empty string when it is not a site. */
  function cleanHost(input) {
    let text = String(input || '').trim().toLowerCase();
    if (!text) return '';
    if (!/^[a-z][a-z0-9+.-]*:\/\//.test(text)) text = `http://${text}`;
    try {
      const host = new URL(text).hostname.replace(/^www\./, '').replace(/\.$/, '');
      return /^[a-z0-9.-]+$|^\[[0-9a-f:]+\]$/.test(host) ? host : '';
    } catch {
      return '';
    }
  }

  /** True when the URL belongs to an allowed site (the site itself or any of its subdomains). */
  function isAllowed(url, allowList) {
    let host;
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { return false; }
    if (!host) return false;
    return (allowList || []).some((site) => host === site || host.endsWith(`.${site}`));
  }

  const isMuted = (tab) => !!tab.mutedInfo?.muted;
  /** Tab is making sound that you can hear right now. */
  const isPlaying = (tab) => !!tab.audible && !isMuted(tab);

  /** Tabs worth listing: playing sound or muted. Playing first, then by window and position. */
  function soundTabs(tabs) {
    return tabs
      .filter((t) => t.audible || isMuted(t))
      .sort((a, b) => (isPlaying(b) - isPlaying(a)) || (a.windowId - b.windowId) || (a.index - b.index));
  }

  const api = { DEFAULTS, getSettings, saveSettings, cleanHost, isAllowed, isMuted, isPlaying, soundTabs };
  (typeof self !== 'undefined' ? self : globalThis).Muter = api;
})();
