/* Editgoo site-access helpers: optional host permissions + persistent content scripts.
   Pattern (keeps install-time permissions minimal):
     manifest: "permissions": ["activeTab", "scripting", "storage"], "optional_host_permissions": ["<all_urls>"]
     - One-off use on the current tab needs only activeTab (granted when the user clicks the toolbar icon,
       a context-menu item or a keyboard command).
     - "Always on for this site" / "on all sites" asks the user for that host access (SiteAccess.request...),
       and the background keeps registered content scripts in sync with whatever the user granted.
   Works as a classic script in pages (window.SiteAccess) and via importScripts() in a service worker
   (self.SiteAccess). */
(() => {
  'use strict';
  const ALL = '<all_urls>';

  const SiteAccess = {
    ALL,

    /** Match pattern for the page's host, e.g. https://example.com/* (match patterns ignore ports). */
    originPattern(url) {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol)) throw new Error('Only http and https pages can be enabled.');
      return `${u.protocol}//${u.hostname}/*`;
    },

    async has(url) {
      try { return await chrome.permissions.contains({ origins: [SiteAccess.originPattern(url)] }); } catch { return false; }
    },

    hasAll() { return chrome.permissions.contains({ origins: [ALL] }); },

    /** Must be the FIRST await inside a click handler (Chrome requires a user gesture). Compute the url beforehand. */
    request(url) { return chrome.permissions.request({ origins: [SiteAccess.originPattern(url)] }); },
    requestAll() { return chrome.permissions.request({ origins: [ALL] }); },

    async revoke(url) {
      try { return await chrome.permissions.remove({ origins: [SiteAccess.originPattern(url)] }); } catch { return false; }
    },
    revokeAll() { return chrome.permissions.remove({ origins: [ALL] }); },

    /** Host patterns the user has granted (manifest host_permissions are included too). */
    async granted() {
      const { origins = [] } = await chrome.permissions.getAll();
      return origins.filter((o) => o === ALL || /^(https?|\*):\/\//.test(o));
    },

    /**
     * Background only. Registers the given content scripts for every granted host and removes them when access is
     * revoked. scripts: [{ id, js: [...], css: [...], runAt: 'document_idle', allFrames: false }].
     * Call it on runtime.onInstalled, runtime.onStartup, permissions.onAdded and permissions.onRemoved.
     */
    async syncContentScripts(scripts) {
      const matches = await SiteAccess.granted();
      const ids = scripts.map((s) => s.id);
      const existing = await chrome.scripting.getRegisteredContentScripts({ ids });
      if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: existing.map((s) => s.id) });
      if (!matches.length) return [];
      await chrome.scripting.registerContentScripts(scripts.map((s) => ({
        runAt: 'document_idle',
        allFrames: false,
        persistAcrossSessions: true,
        ...s,
        matches,
      })));
      return matches;
    },

    /** Background only: wire syncContentScripts to every event that can change access. */
    keepInSync(scripts) {
      const sync = () => SiteAccess.syncContentScripts(scripts).catch((err) => console.warn('Editgoo: content script sync failed', err));
      chrome.runtime.onInstalled.addListener(sync);
      chrome.runtime.onStartup.addListener(sync);
      chrome.permissions.onAdded.addListener(sync);
      chrome.permissions.onRemoved.addListener(sync);
      return sync;
    },
  };

  (typeof self !== 'undefined' ? self : window).SiteAccess = SiteAccess;
})();
