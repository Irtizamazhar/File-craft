/* Hands PDF bytes from the popup to the editor tab through the extension's own IndexedDB (same origin). */
(function () {
  const DB = 'egpdf-handoff';
  const open = () => new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const run = async (mode, fn) => {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('files', mode);
        const result = fn(tx.objectStore('files'));
        tx.oncomplete = () => resolve(result.result);
        tx.onerror = () => reject(tx.error);
      });
    } finally { db.close(); }
  };
  globalThis.EGHandoff = {
    put: (key, value) => run('readwrite', (s) => s.put(value, key)),
    take: async (key) => {
      const value = await run('readonly', (s) => s.get(key));
      await run('readwrite', (s) => s.delete(key));
      return value;
    },
  };
})();
