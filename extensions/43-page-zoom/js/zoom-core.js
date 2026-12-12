/* Editgoo Page Zoom: zoom levels, settings and the per-site zoom list, shared by the popup and the service worker.
   Classic script: defines self.ZoomCore. Zoom values are factors (1 = 100%). */
(() => {
  'use strict';

  // Chrome's own zoom steps, used by the -/+ buttons and the keyboard shortcuts.
  const LEVELS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
  const PRESETS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];

  const DEFAULTS = Object.freeze({
    defaultZoom: 1,   // zoom for sites without their own zoom
    remember: true,   // save zoom changes (keyboard, mouse wheel, menu) as the site's zoom
    hover: Object.freeze({ enabled: true, modifier: 'none', delay: 300, minSize: 48 }),
  });

  const same = (a, b) => Math.abs(a - b) < 0.005;
  const round = (f) => Math.round(f * 100) / 100;
  const pct = (f) => `${Math.round(f * 100)}%`;

  /** Next zoom step up (dir > 0) or down (dir < 0) from the current factor. */
  function step(current, dir) {
    if (dir > 0) return LEVELS.find((l) => l > current + 0.005) ?? LEVELS[LEVELS.length - 1];
    return [...LEVELS].reverse().find((l) => l < current - 0.005) ?? LEVELS[0];
  }

  /** Zoom key of a page: its host name (Chrome also keeps zoom per host). Empty for non-web pages. */
  function siteKey(url) {
    try {
      const u = new URL(url);
      return /^https?:$/.test(u.protocol) ? u.hostname : '';
    } catch {
      return '';
    }
  }

  /**
   * Zoom the extension wants for a page, or null to leave Chrome's own zoom alone.
   * - a site with its own zoom gets it;
   * - otherwise the default zoom, except when it is 100% and "remember" is on: then zoom levels you set in Chrome
   *   yourself are kept (only sites that got an earlier non-100% default from the extension are set back).
   */
  function desiredZoom(url, sites, settings, defaulted = []) {
    const key = siteKey(url);
    if (!key) return null;
    if (sites[key] !== undefined) return sites[key];
    const def = settings.defaultZoom || 1;
    if (same(def, 1) && settings.remember && !defaulted.includes(key)) return null;
    return def;
  }

  async function getSettings() {
    const { settings } = await chrome.storage.local.get('settings');
    return { ...DEFAULTS, ...(settings || {}), hover: { ...DEFAULTS.hover, ...(settings?.hover || {}) } };
  }
  async function saveSettings(patch) {
    const next = { ...(await getSettings()), ...patch };
    await chrome.storage.local.set({ settings: next });
    return next;
  }
  async function getSites() {
    const { sites = {} } = await chrome.storage.local.get('sites');
    return sites;
  }
  const setSites = (sites) => chrome.storage.local.set({ sites });

  const api = { LEVELS, PRESETS, DEFAULTS, same, round, pct, step, siteKey, desiredZoom, getSettings, saveSettings, getSites, setSites };
  (typeof self !== 'undefined' ? self : globalThis).ZoomCore = api;
})();
