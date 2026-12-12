/* Form Recovery page script. Runs only on the sites where you turned autosave on. Saves what you type into ordinary
   text fields and text areas, 1 second after you stop typing and when you leave the page. It never fills in a field,
   never submits a form and skips password, payment, one-time-code and other sensitive fields (see content/fields.js).
   Needs js/sensitive.js and content/fields.js first. */
(() => {
  'use strict';
  if (window.__egFR) return;
  const F = window.__egFRFields;
  const DELAY = 1000;
  let settings = { skipOff: true, disabledSites: [] };
  const pending = new Map(); // field -> timer
  let queue = Promise.resolve();

  const siteOff = () => (settings.disabledSites || []).includes(location.hostname);

  function badge(record) {
    const count = record ? Object.keys(record.fields || {}).length : 0;
    chrome.runtime.sendMessage({ type: 'fr-count', count }).catch(() => {});
  }

  async function write(pageKey, field, value) {
    const storeKey = `fr:${pageKey}`;
    const record = (await chrome.storage.local.get(storeKey))[storeKey] || { url: pageKey, title: '', fields: {} };
    if (value === null) {
      // Not allowed (sensitive): make sure no earlier copy of this field is kept.
      if (!record.fields[field.key]) return;
      delete record.fields[field.key];
    } else {
      record.fields[field.key] = {
        key: field.key, label: field.label, value: value.slice(0, F.MAX_CHARS), truncated: value.length > F.MAX_CHARS, updated: Date.now(),
      };
    }
    record.url = pageKey;
    record.title = document.title.slice(0, 200);
    record.updated = Date.now();
    if (Object.keys(record.fields).length) await chrome.storage.local.set({ [storeKey]: record });
    else await chrome.storage.local.remove(storeKey);
    badge(record);
  }

  function save(el) {
    if (siteOff() || !el.isConnected) return;
    const field = F.keyedFields().find((f) => f.el === el);
    if (!field) return;
    const value = el.value;
    const blocked = F.exclusion(el, settings) || (F.sensitiveValue(value) ? 'sensitive-value' : '');
    if (!blocked && value.trim().length < 2) return; // nothing worth recovering; the last saved text is kept
    const pageKey = F.normUrl(location.href);
    queue = queue.then(() => write(pageKey, field, blocked ? null : value)).catch(() => {});
  }

  function flush() {
    for (const [el, timer] of pending) { clearTimeout(timer); save(el); }
    pending.clear();
  }

  document.addEventListener('input', (e) => {
    if (!e.isTrusted || !F.candidate(e.target)) return; // typed by you, in a plain text field or text area
    const el = e.target;
    clearTimeout(pending.get(el));
    pending.set(el, setTimeout(() => { pending.delete(el); save(el); }, DELAY));
  }, true);
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes['fr:settings']) settings = { ...settings, ...(changes['fr:settings'].newValue || {}) };
  });

  (async () => {
    const pageKey = `fr:${F.normUrl(location.href)}`;
    const data = await chrome.storage.local.get(['fr:settings', pageKey]);
    settings = { ...settings, ...(data['fr:settings'] || {}) };
    if (data[pageKey]) badge(data[pageKey]);
  })();

  window.__egFR = { flush, pending: () => pending.size };
})();
