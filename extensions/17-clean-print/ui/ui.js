/* Editgoo extension UI helpers (classic script, defines window.EG). Copy into each extension as ui/ui.js.
   No network access, no tracking. Works in popups, options pages and full extension pages. */
(() => {
  'use strict';
  const EG = {};

  EG.$ = (sel, root = document) => root.querySelector(sel);
  EG.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /** Build DOM safely: EG.el('button', {class: 'eg-btn', onclick: fn, title: 'x'}, 'Text', childNode). Text is never parsed as HTML. */
  EG.el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
      else if (value === true) node.setAttribute(key, '');
      else node.setAttribute(key, String(value));
    }
    for (const child of children.flat()) {
      if (child === undefined || child === null || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  };

  EG.escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let toastWrap;
  /** Short message at the bottom of the page. type: 'info' | 'ok' | 'error'. */
  EG.toast = (message, type = 'info', ms = 2200) => {
    if (!toastWrap || !toastWrap.isConnected) {
      toastWrap = EG.el('div', { class: 'eg-toast-wrap', role: 'status', 'aria-live': 'polite' });
      document.body.append(toastWrap);
    }
    const toast = EG.el('div', { class: `eg-toast ${type}` }, message);
    toastWrap.append(toast);
    setTimeout(() => toast.remove(), ms);
  };

  /** Copy text to the clipboard. Returns true on success. */
  EG.copy = async (text) => {
    try {
      await navigator.clipboard.writeText(String(text));
      return true;
    } catch {
      const area = EG.el('textarea', { style: { position: 'fixed', opacity: '0', top: '0', left: '0' } });
      area.value = String(text);
      document.body.append(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      area.remove();
      return ok;
    }
  };

  /** Save data as a file through a normal browser download (no "downloads" permission needed). */
  EG.download = (filename, data, mime = 'text/plain;charset=utf-8') => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = EG.el('a', { href: url, download: filename, style: { display: 'none' } });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  /** The tab the user is looking at (works from popups, side panels and extension pages). */
  EG.activeTab = async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tab;
  };

  /** Chrome does not let extensions run scripts on its own pages, other extensions or the web store. */
  EG.canScript = (url) => {
    if (!url || !/^(https?|file):/i.test(url)) return false;
    return !/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)/i.test(url);
  };

  EG.hostname = (url) => { try { return new URL(url).hostname; } catch { return ''; } };
  EG.origin = (url) => { try { return new URL(url).origin; } catch { return ''; } };

  /** chrome.storage.local helpers with defaults. */
  EG.store = {
    async get(key, fallback) {
      const data = await chrome.storage.local.get(key);
      return data[key] === undefined ? fallback : data[key];
    },
    set(key, value) { return chrome.storage.local.set({ [key]: value }); },
    remove(key) { return chrome.storage.local.remove(key); },
  };

  EG.debounce = (fn, ms = 300) => {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  };

  EG.fmtBytes = (bytes) => {
    if (!Number.isFinite(bytes)) return '';
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes, i = 0;
    while (value >= 1024 && i < units.length - 1) { value /= 1024; i++; }
    return `${value.toFixed(i && value < 10 ? 1 : 0)} ${units[i]}`;
  };

  EG.fmtDuration = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
    if (m) return `${m}m ${String(sec).padStart(2, '0')}s`;
    return `${sec}s`;
  };

  EG.fmtDate = (ts) => new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  /** Today's date as YYYY-MM-DD in local time (for file names and daily stats). */
  EG.today = (date = new Date()) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };

  /** CSV with proper quoting. rows: array of arrays. */
  EG.toCsv = (rows) => rows.map((row) => row.map((cell) => {
    const text = String(cell ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(',')).join('\r\n');

  /** Wire up .eg-tabs: buttons with data-tab="x" (inside root) show the element with data-panel="x" (inside panelRoot). */
  EG.tabs = (root, onChange, panelRoot = document) => {
    const tabs = EG.$$('[data-tab]', root);
    const show = (name) => {
      for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.tab === name));
      for (const panel of EG.$$('[data-panel]', panelRoot)) panel.hidden = panel.dataset.panel !== name;
      if (onChange) onChange(name);
    };
    for (const tab of tabs) {
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', () => show(tab.dataset.tab));
    }
    const first = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    if (first) show(first.dataset.tab);
    return show;
  };

  window.EG = EG;
})();
