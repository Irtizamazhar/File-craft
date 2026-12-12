/* Editgoo Session Manager: capture, restore, import/export of sessions. Shared by the popup and the service worker.
   Classic script: defines self.SessionCore.
   A session: { id, name, kind: 'manual'|'auto'|'previous', scope: 'window'|'all', createdAt, updatedAt,
                windows: [{ state, left, top, width, height, tabs: [{ url, title, pinned, active, group }],
                            groups: [{ title, color, collapsed }] }] } */
(() => {
  'use strict';

  const GROUP_COLORS = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'];
  const DEFAULTS = Object.freeze({ autosaveMinutes: 5, lazy: false });
  const OWN = typeof chrome !== 'undefined' && chrome.runtime?.getURL ? chrome.runtime.getURL('') : 'chrome-extension://self/';
  const MAX_AUTOSAVES = 5;

  const tabUrl = (t) => t.url || t.pendingUrl || '';
  const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `s${Date.now()}${Math.random().toString(16).slice(2)}`);
  const countTabs = (session) => (session?.windows || []).reduce((n, w) => n + w.tabs.length, 0);

  /** Data for one browser window (populated) – own extension pages and private windows are never saved. */
  function windowData(win, groupsById) {
    const tabs = (win.tabs || []).filter((t) => tabUrl(t) && !tabUrl(t).startsWith(OWN));
    const groupIds = [...new Set(tabs.map((t) => t.groupId).filter((id) => id !== undefined && id !== -1))];
    return {
      state: win.state || 'normal',
      left: win.left, top: win.top, width: win.width, height: win.height,
      tabs: tabs.map((t) => ({
        url: tabUrl(t),
        title: String(t.title || '').slice(0, 500),
        pinned: !!t.pinned,
        active: !!t.active,
        group: t.groupId === undefined || t.groupId === -1 ? null : groupIds.indexOf(t.groupId),
      })),
      groups: groupIds.map((id) => {
        const g = groupsById.get(id) || {};
        return { title: g.title || '', color: GROUP_COLORS.includes(g.color) ? g.color : 'grey', collapsed: !!g.collapsed };
      }),
    };
  }

  /** Captures the tabs of one window (scope 'window') or all normal windows (scope 'all'). */
  async function capture(scope = 'all', windowId) {
    const wins = scope === 'window'
      ? [await chrome.windows.get(windowId, { populate: true })]
      : await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] });
    const groups = await chrome.tabGroups.query({}).catch(() => []);
    const byId = new Map(groups.map((g) => [g.id, g]));
    return wins.filter((w) => !w.incognito).map((w) => windowData(w, byId)).filter((w) => w.tabs.length);
  }

  /** Addresses Chrome may open from an extension. Others are reported as skipped. */
  const restorable = (url) => /^(https?|file|ftp|chrome|edge|about):/i.test(url || '') && !/^about:(?!blank$)/i.test(url);

  /**
   * Opens saved windows (service worker only – focusing a new window closes the popup).
   * options: { lazy: unload background tabs until clicked, windowIndex: only that window }.
   */
  async function restore(session, { lazy = false, windowIndex = null } = {}) {
    const report = { windows: 0, tabs: 0, skipped: [] };
    const list = windowIndex === null ? session.windows : [session.windows[windowIndex]].filter(Boolean);
    for (const w of list) {
      const specs = w.tabs.filter((t) => {
        const ok = restorable(t.url);
        if (!ok) report.skipped.push(t.url);
        return ok;
      });
      if (!specs.length) continue;
      const createData = { focused: true };
      if (w.state === 'maximized' || w.state === 'fullscreen') createData.state = 'maximized';
      else if (w.state !== 'minimized' && [w.left, w.top, w.width, w.height].every(Number.isFinite)) {
        Object.assign(createData, { left: w.left, top: w.top, width: w.width, height: w.height });
      }
      let win;
      try {
        win = await chrome.windows.create(createData);
      } catch {
        win = await chrome.windows.create({ focused: true }); // saved bounds outside the current screens
      }
      const blank = win.tabs?.[0]?.id;
      const created = [];
      for (const spec of specs) {
        try {
          const tab = await chrome.tabs.create({ windowId: win.id, url: spec.url, pinned: !!spec.pinned, active: false });
          created.push({ spec, id: tab.id });
        } catch {
          report.skipped.push(spec.url); // Chrome refused this address
        }
      }
      const groups = new Map();
      for (const c of created) {
        if (c.spec.group === null || c.spec.group === undefined || c.spec.pinned) continue;
        if (!groups.has(c.spec.group)) groups.set(c.spec.group, []);
        groups.get(c.spec.group).push(c.id);
      }
      for (const [index, tabIds] of groups) {
        const info = (w.groups || [])[index] || {};
        try {
          const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId: win.id } });
          await chrome.tabGroups.update(groupId, { title: info.title || '', color: GROUP_COLORS.includes(info.color) ? info.color : 'grey' });
        } catch { /* grouping is best effort */ }
      }
      if (created.length) {
        const active = created.find((c) => c.spec.active) || created[0];
        await chrome.tabs.update(active.id, { active: true }).catch(() => {});
        if (blank !== undefined) await chrome.tabs.remove(blank).catch(() => {});
        if (lazy) {
          // Unload the other tabs: they stay in the tab strip and load when clicked.
          for (const c of created) if (c.id !== active.id) await chrome.tabs.discard(c.id).catch(() => {});
        }
        report.windows++;
        report.tabs += created.length;
      } else if (win.id !== undefined) {
        await chrome.windows.remove(win.id).catch(() => {});
      }
    }
    return report;
  }

  /** Same tabs in the same order (used to avoid identical auto-saves). */
  const fingerprint = (session) => JSON.stringify(session.windows.map((w) => w.tabs.map((t) => [t.url, t.pinned, t.group])));

  // ---------------------------------------------------------------- export / import
  function exportJson(sessions) {
    return JSON.stringify({ format: 'editgoo-sessions', version: 1, exportedAt: new Date().toISOString(), sessions }, null, 2);
  }

  function exportUrls(sessions) {
    const lines = [];
    for (const s of sessions) {
      lines.push(`# ${s.name} (${new Date(s.createdAt).toLocaleString()})`);
      s.windows.forEach((w, i) => {
        if (s.windows.length > 1) lines.push(`## Window ${i + 1}`);
        for (const t of w.tabs) lines.push(t.url);
      });
      lines.push('');
    }
    return lines.join('\n');
  }

  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const num = (v) => (Number.isFinite(v) ? Math.round(v) : undefined);

  /** Validates and cleans imported JSON. Returns { sessions, errors }. Unknown fields are dropped. */
  function parseImport(text) {
    let data;
    try { data = JSON.parse(text); } catch { return { sessions: [], errors: ['The file is not valid JSON.'] }; }
    const raw = Array.isArray(data) ? data : Array.isArray(data?.sessions) ? data.sessions : data?.windows ? [data] : null;
    if (!raw) return { sessions: [], errors: ['No sessions found in this file.'] };
    const sessions = [];
    const errors = [];
    raw.slice(0, 500).forEach((s, i) => {
      const windows = (Array.isArray(s?.windows) ? s.windows : []).slice(0, 50).map((w) => {
        const groups = (Array.isArray(w?.groups) ? w.groups : []).slice(0, 100).map((g) => ({
          title: str(g?.title, 100), color: GROUP_COLORS.includes(g?.color) ? g.color : 'grey', collapsed: !!g?.collapsed,
        }));
        const tabs = (Array.isArray(w?.tabs) ? w.tabs : []).slice(0, 1000)
          .filter((t) => typeof t?.url === 'string' && /^[a-z][a-z0-9+.-]*:/i.test(t.url) && !/^(javascript|data):/i.test(t.url))
          .map((t) => ({
            url: t.url.slice(0, 4000),
            title: str(t.title, 500),
            pinned: !!t.pinned,
            active: !!t.active,
            group: Number.isInteger(t.group) && t.group >= 0 && t.group < groups.length ? t.group : null,
          }));
        return { state: ['normal', 'maximized', 'minimized', 'fullscreen'].includes(w?.state) ? w.state : 'normal', left: num(w?.left), top: num(w?.top), width: num(w?.width), height: num(w?.height), tabs, groups };
      }).filter((w) => w.tabs.length);
      if (!windows.length) { errors.push(`Session ${i + 1} has no valid tabs and was skipped.`); return; }
      const created = Number.isFinite(s.createdAt) ? s.createdAt : Date.parse(s.createdAt) || Date.now();
      sessions.push({ id: newId(), name: str(s.name, 120) || `Imported session ${i + 1}`, kind: 'manual', scope: s.scope === 'window' ? 'window' : 'all', createdAt: created, updatedAt: Date.now(), windows });
    });
    return { sessions, errors };
  }

  // ---------------------------------------------------------------- storage
  async function getAll() {
    const data = await chrome.storage.local.get(['sessions', 'autosaves', 'previous', 'settings']);
    return {
      sessions: data.sessions || [],
      autosaves: data.autosaves || [],
      previous: data.previous || null,
      settings: { ...DEFAULTS, ...(data.settings || {}) },
    };
  }

  /** Finds a stored session by where it lives. */
  async function find(source, id) {
    const all = await getAll();
    if (source === 'previous') return all.previous;
    return (source === 'autosaves' ? all.autosaves : all.sessions).find((s) => s.id === id) || null;
  }

  const api = { GROUP_COLORS, DEFAULTS, MAX_AUTOSAVES, newId, countTabs, capture, restorable, restore, fingerprint, exportJson, exportUrls, parseImport, getAll, find };
  (typeof self !== 'undefined' ? self : globalThis).SessionCore = api;
})();
