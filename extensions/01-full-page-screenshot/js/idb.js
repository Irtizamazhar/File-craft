/* Editgoo Screenshot – tiny IndexedDB store for captures (shared by the service worker and the editor page).
   Screenshots are kept only on this device and removed after a day (or when more than 6 are stored).
   Classic script: self.EGShots (importScripts in the worker, <script> in pages). */
(function (root) {
  'use strict';
  const DB = 'editgoo-screenshots';
  const STORE = 'shots';
  const MAX_AGE = 24 * 3600 * 1000;
  const MAX_COUNT = 6;

  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function tx(mode, fn) {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const result = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(result && 'result' in result ? result.result : result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      });
    } finally {
      db.close();
    }
  }

  const put = (shot) => tx('readwrite', (s) => s.put(shot));
  const get = (id) => tx('readonly', (s) => s.get(id));
  const remove = (id) => tx('readwrite', (s) => s.delete(id));
  const all = () => tx('readonly', (s) => s.getAll());

  /** Removes old captures. Keeps `keepId` in any case. */
  async function cleanup(keepId) {
    const shots = (await all()).sort((a, b) => b.createdAt - a.createdAt);
    const now = Date.now();
    const drop = shots.filter((s, i) => s.id !== keepId && (now - s.createdAt > MAX_AGE || i >= MAX_COUNT));
    for (const s of drop) await remove(s.id);
    return drop.length;
  }

  root.EGShots = { put, get, remove, all, cleanup };
})(typeof self !== 'undefined' ? self : globalThis);
