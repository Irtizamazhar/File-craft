/* Editgoo Tab Manager: tab helpers shared by the popup, the full-page manager and the service worker.
   Classic script: defines self.TabCore. */
(() => {
  'use strict';

  const GROUP_COLORS = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'];
  // Approximate colours Chrome uses for tab groups (for the dots in the list).
  const COLOR_HEX = { grey: '#5f6368', blue: '#1a73e8', red: '#d93025', yellow: '#e8a400', green: '#188038', pink: '#d01884', purple: '#a142f4', cyan: '#007b83', orange: '#fa903e' };

  const tabUrl = (tab) => tab.url || tab.pendingUrl || '';

  /** "example.com" for web pages, "Local files" / "Browser pages" for the rest. */
  function domainOf(url) {
    let u;
    try { u = new URL(url); } catch { return 'Other'; }
    if (/^https?:$/.test(u.protocol)) return u.hostname.replace(/^www\./, '') || 'Other';
    if (u.protocol === 'file:') return 'Local files';
    return 'Browser pages';
  }

  /** Same domain → same group colour. */
  function colorFor(domain) {
    let hash = 0;
    for (const ch of String(domain)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return GROUP_COLORS[1 + (hash % (GROUP_COLORS.length - 1))]; // skip grey
  }

  /** Every word of the query must appear in the title or the address (case-insensitive). */
  function matches(tab, query) {
    const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const text = `${tab.title || ''} ${tabUrl(tab)}`.toLowerCase();
    return words.every((w) => text.includes(w));
  }

  const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
  /** mode: index (tab order) | title | domain | recent (last used first). */
  function sortTabs(tabs, mode = 'index') {
    const list = [...tabs];
    const byIndex = (a, b) => a.windowId - b.windowId || a.index - b.index;
    if (mode === 'title') return list.sort((a, b) => collator.compare(a.title || '', b.title || '') || byIndex(a, b));
    if (mode === 'domain') return list.sort((a, b) => collator.compare(domainOf(tabUrl(a)), domainOf(tabUrl(b))) || collator.compare(a.title || '', b.title || ''));
    if (mode === 'recent') return list.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0) || byIndex(a, b));
    return list.sort(byIndex);
  }

  /** { domain: [tabs] } sorted by number of tabs (most first). */
  function byDomain(tabs) {
    const map = new Map();
    for (const tab of tabs) {
      const d = domainOf(tabUrl(tab));
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(tab);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length || collator.compare(a[0], b[0]));
  }

  /**
   * Plan for "Group by domain": domains with at least 2 ungrouped, unpinned web tabs in the window.
   * Returns [{ domain, tabIds, color }].
   */
  function domainGroupPlan(tabs) {
    const candidates = tabs.filter((t) => !t.pinned && t.groupId === -1 && /^https?:/i.test(tabUrl(t)));
    return byDomain(candidates).filter(([, list]) => list.length >= 2)
      .map(([domain, list]) => ({ domain, tabIds: list.map((t) => t.id), color: colorFor(domain) }));
  }

  /** Data saved for a set of tabs. groupsById: Map(groupId → tabGroup). Own extension pages are skipped. */
  function snapshot(tabs, groupsById, ownPrefix = '') {
    const kept = tabs.filter((t) => tabUrl(t) && !(ownPrefix && tabUrl(t).startsWith(ownPrefix)));
    const groupIds = [...new Set(kept.map((t) => t.groupId).filter((id) => id !== undefined && id !== -1))];
    return {
      tabs: kept.map((t) => ({ url: tabUrl(t), title: t.title || '', pinned: !!t.pinned, group: t.groupId === -1 || t.groupId === undefined ? null : groupIds.indexOf(t.groupId) })),
      groups: groupIds.map((id) => {
        const g = groupsById.get(id) || {};
        return { title: g.title || '', color: GROUP_COLORS.includes(g.color) ? g.color : 'grey', collapsed: !!g.collapsed };
      }),
    };
  }

  /** Recreates saved tabs (and their groups). target: 'new' window or an existing windowId. Service worker only. */
  async function restoreSet(set, target = 'new') {
    const specs = (set.tabs || []).filter((t) => t && /^[a-z][a-z0-9+.-]*:/i.test(t.url || ''));
    if (!specs.length) return { opened: 0, skipped: 0 };
    let windowId = target;
    let blankTab = null;
    if (target === 'new') {
      const win = await chrome.windows.create({ focused: true });
      windowId = win.id;
      blankTab = win.tabs?.[0]?.id ?? null; // the new tab page of the new window, removed at the end
    }
    const created = [];
    let skipped = 0;
    for (const spec of specs) {
      try {
        const tab = await chrome.tabs.create({ windowId, url: spec.url, pinned: !!spec.pinned, active: false });
        created.push({ spec, id: tab.id });
      } catch {
        skipped++; // Chrome refuses some addresses (for example some chrome:// pages)
      }
    }
    const groups = new Map();
    for (const c of created) {
      if (c.spec.group === null || c.spec.group === undefined || c.spec.pinned) continue;
      if (!groups.has(c.spec.group)) groups.set(c.spec.group, []);
      groups.get(c.spec.group).push(c.id);
    }
    for (const [index, tabIds] of groups) {
      const info = (set.groups || [])[index] || {};
      const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId } });
      await chrome.tabGroups.update(groupId, { title: info.title || '', color: GROUP_COLORS.includes(info.color) ? info.color : 'grey' });
      if (info.collapsed) await chrome.tabGroups.update(groupId, { collapsed: true }).catch(() => {});
    }
    if (created.length) {
      if (target === 'new') await chrome.tabs.update(created[0].id, { active: true }).catch(() => {});
      if (blankTab !== null) await chrome.tabs.remove(blankTab).catch(() => {});
    }
    return { opened: created.length, skipped, windowId };
  }

  /** Moves tabs into a new window, keeping their order. Service worker only (the popup closes when focus moves). */
  async function moveToNewWindow(tabIds) {
    if (!tabIds.length) return null;
    const win = await chrome.windows.create({ tabId: tabIds[0], focused: true });
    if (tabIds.length > 1) await chrome.tabs.move(tabIds.slice(1), { windowId: win.id, index: -1 });
    return win.id;
  }

  const api = { GROUP_COLORS, COLOR_HEX, tabUrl, domainOf, colorFor, matches, sortTabs, byDomain, domainGroupPlan, snapshot, restoreSet, moveToNewWindow };
  (typeof self !== 'undefined' ? self : globalThis).TabCore = api;
})();
