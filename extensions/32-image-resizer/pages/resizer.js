'use strict';
// Image Resizer page: add images (pick, drop, paste, right-click menu), resize/convert/compress them locally,
// download one by one or all as a ZIP (fflate). Settings are saved in chrome.storage.local; images are never stored.
(() => {
  const I = window.EGImage;
  const $ = (id) => document.getElementById(id);
  const DEFAULTS = {
    mode: 'size', width: 1200, height: '', lock: true, fit: 'stretch', percent: 50, noEnlarge: true,
    format: 'same', quality: 82, useTarget: false, targetKB: 200, background: '#ffffff',
  };
  const settings = { ...DEFAULTS };
  let loaded = false;
  let busy = false;
  let nextId = 1;
  const items = []; // { id, file, name, type, size, width, height, thumb, result, error }

  const save = () => { if (loaded) chrome.storage.local.set({ settings: { ...settings } }); };

  function notice(message, type = 'info', action) {
    const box = $('notice');
    box.className = `eg-notice${type === 'warn' ? ' eg-notice-warn' : type === 'error' ? ' eg-notice-error' : type === 'ok' ? ' eg-notice-ok' : ''}`;
    box.replaceChildren(message);
    if (action) box.append(' ', action);
    box.hidden = !message;
  }

  // ---------------------------------------------------------------- settings UI
  function writeControls() {
    $('width').value = settings.width || '';
    $('height').value = settings.height || '';
    $('lock').setAttribute('aria-pressed', String(!!settings.lock));
    $('fit').value = settings.fit;
    $('fit-field').hidden = settings.lock;
    $('lock-hint').textContent = settings.lock
      ? 'Aspect ratio kept: each image fits inside this width and height. Leave one box empty for "auto".'
      : 'Aspect ratio not locked. With only one size set, the other follows the image ratio.';
    $('percent').value = settings.percent;
    $('percent-range').value = Math.min(200, settings.percent);
    $('no-enlarge').checked = settings.noEnlarge;
    $('no-enlarge-field').hidden = settings.mode === 'original';
    $('format').value = settings.format;
    $('quality').value = settings.quality;
    $('quality-value').textContent = `(${settings.quality})`;
    $('use-target').checked = settings.useTarget;
    $('target-row').hidden = !settings.useTarget;
    $('target').value = settings.targetKB;
    $('background').value = settings.background;
    $('quality-field').hidden = settings.format === 'png';
  }

  function changed(patch) {
    Object.assign(settings, patch);
    writeControls();
    save();
    let had = false;
    for (const it of items) if (it.result || it.error) { had = true; clearResult(it); }
    if (had) renderList();
  }

  const showMode = EG.tabs($('mode-tabs'), (mode) => { if (loaded) changed({ mode }); });
  const num = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? n : ''; };
  $('width').addEventListener('input', (e) => changed({ width: num(e.target.value) }));
  $('height').addEventListener('input', (e) => changed({ height: num(e.target.value) }));
  $('lock').addEventListener('click', () => changed({ lock: !settings.lock }));
  $('fit').addEventListener('change', (e) => changed({ fit: e.target.value }));
  $('percent').addEventListener('input', (e) => { const p = num(e.target.value); if (p) changed({ percent: Math.min(1000, p) }); });
  $('percent-range').addEventListener('input', (e) => changed({ percent: Number(e.target.value) }));
  $('no-enlarge').addEventListener('change', (e) => changed({ noEnlarge: e.target.checked }));
  $('format').addEventListener('change', (e) => changed({ format: e.target.value }));
  $('quality').addEventListener('input', (e) => changed({ quality: Number(e.target.value) }));
  $('use-target').addEventListener('change', (e) => changed({ useTarget: e.target.checked }));
  $('target').addEventListener('input', (e) => { const k = num(e.target.value); if (k) changed({ targetKB: k }); });
  $('background').addEventListener('input', (e) => changed({ background: e.target.value }));

  // ---------------------------------------------------------------- files
  function clearResult(it) {
    if (it.result?.url) URL.revokeObjectURL(it.result.url);
    it.result = null;
    it.error = '';
  }

  async function addFiles(fileList) {
    const files = [...fileList].filter((f) => f && (f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|svg)$/i.test(f.name || '')));
    if (!files.length) { notice('Those files are not images.', 'warn'); return; }
    notice('');
    for (const file of files) {
      const it = { id: nextId++, file, name: file.name || 'image', type: file.type, size: file.size, width: 0, height: 0, thumb: URL.createObjectURL(file), result: null, error: '' };
      try {
        const bmp = await I.decode(file);
        it.width = bmp.width;
        it.height = bmp.height;
        bmp.close?.();
      } catch (err) {
        it.error = err.message || 'This image could not be opened.';
      }
      items.push(it);
    }
    renderList();
  }

  function renderList() {
    const list = $('list');
    list.replaceChildren(...items.map((it) => {
      const r = it.result;
      const metaLines = [EG.el('div', { class: 'rz-line' }, it.width ? `Original: ${it.width} × ${it.height} px · ${EG.fmtBytes(it.size)}` : `Original: ${EG.fmtBytes(it.size)}`)];
      if (r) {
        const saving = 1 - r.blob.size / it.size;
        metaLines.push(EG.el('div', { class: 'rz-line rz-out' },
          'New: ', EG.el('b', {}, `${r.width} × ${r.height} px · ${EG.fmtBytes(r.blob.size)} · ${I.EXT[r.type].toUpperCase()}`), ' ',
          EG.el('span', { class: `rz-saving ${saving >= 0 ? 'good' : 'bad'}` }, saving >= 0 ? `−${Math.round(saving * 100)}%` : `+${Math.round(-saving * 100)}%`)));
        if (r.note) metaLines.push(EG.el('div', { class: 'rz-note' }, r.note));
      }
      if (it.error) metaLines.push(EG.el('div', { class: 'rz-err' }, it.error));
      const actions = EG.el('div', { class: 'rz-actions' });
      if (r) actions.append(EG.el('button', { class: 'eg-btn eg-btn-sm eg-btn-primary', type: 'button', dataset: { download: String(it.id) } }, 'Download'));
      actions.append(EG.el('button', { class: 'eg-icon-btn', type: 'button', title: 'Remove', 'aria-label': `Remove ${it.name}`, dataset: { remove: String(it.id) } }, '×'));
      return EG.el('div', { class: 'rz-item', dataset: { id: String(it.id) } },
        EG.el('img', { class: 'rz-thumb', src: r?.url || it.thumb, alt: '' }),
        EG.el('div', { class: 'rz-meta' }, EG.el('div', { class: 'rz-name', title: it.name }, it.name), ...metaLines),
        actions);
    }));
    const usable = items.filter((it) => it.width).length;
    $('process').disabled = busy || !usable;
    if (!busy) $('process').textContent = usable ? `Resize & compress ${usable} image${usable === 1 ? '' : 's'}` : 'Resize & compress';
    const done = items.filter((it) => it.result);
    $('zip').hidden = done.length < 2;
    const summary = $('summary');
    if (done.length) {
      const before = done.reduce((s, it) => s + it.size, 0);
      const after = done.reduce((s, it) => s + it.result.blob.size, 0);
      summary.replaceChildren(EG.el('b', {}, `${done.length} image${done.length === 1 ? '' : 's'} ready`),
        EG.el('span', {}, `${EG.fmtBytes(before)} → ${EG.fmtBytes(after)}`),
        EG.el('span', { class: `rz-saving ${after <= before ? 'good' : 'bad'}` }, after <= before ? `${Math.round((1 - after / before) * 100)}% smaller` : `${Math.round((after / before - 1) * 100)}% larger`));
      summary.hidden = false;
    } else summary.hidden = true;
  }

  $('list').addEventListener('click', (e) => {
    const dl = e.target.closest('[data-download]');
    if (dl) {
      const it = items.find((x) => x.id === Number(dl.dataset.download));
      if (it?.result) EG.download(I.outputName(it.name, it.result.type), it.result.blob);
      return;
    }
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      const i = items.findIndex((x) => x.id === Number(rm.dataset.remove));
      if (i >= 0) { clearResult(items[i]); URL.revokeObjectURL(items[i].thumb); items.splice(i, 1); renderList(); }
    }
  });

  async function processAll() {
    if (busy) return;
    busy = true;
    const todo = items.filter((it) => it.width);
    const opts = { ...settings, targetKB: settings.useTarget ? settings.targetKB : 0 };
    let n = 0;
    $('process').disabled = true;
    for (const it of todo) {
      n++;
      $('process').textContent = `Processing ${n} of ${todo.length}…`;
      clearResult(it);
      try {
        const r = await I.processImage(it.file, opts);
        it.result = { ...r, url: URL.createObjectURL(r.blob) };
      } catch (err) {
        it.error = err?.message || 'Could not process this image.';
      }
      renderList();
    }
    busy = false;
    renderList();
    const ok = items.filter((it) => it.result).length;
    notice(ok ? `Done: ${ok} image${ok === 1 ? '' : 's'} ready to download.` : 'No image could be processed.', ok ? 'ok' : 'error');
  }
  $('process').addEventListener('click', processAll);

  $('zip').addEventListener('click', async () => {
    const done = items.filter((it) => it.result);
    if (!done.length) return;
    $('zip').disabled = true;
    try {
      const names = I.uniqueNames(done.map((it) => I.outputName(it.name, it.result.type)));
      const entries = {};
      for (let i = 0; i < done.length; i++) entries[names[i]] = new Uint8Array(await done[i].result.blob.arrayBuffer());
      const zipped = window.fflate.zipSync(entries, { level: 0 }); // images are already compressed
      EG.download(`images-resized-${EG.today()}.zip`, new Blob([zipped], { type: 'application/zip' }));
    } finally {
      $('zip').disabled = false;
    }
  });

  // ---------------------------------------------------------------- adding images
  $('choose').addEventListener('click', (e) => { e.stopPropagation(); $('file-input').click(); });
  $('drop').addEventListener('click', () => $('file-input').click());
  $('drop').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file-input').click(); } });
  $('file-input').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  document.addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('is-over'); });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('is-over'); });
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    $('drop').classList.remove('is-over');
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  });
  document.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); addFiles(files); }
  });

  // ---------------------------------------------------------------- right-click image
  function nameFromUrl(src, type) {
    let name = 'image';
    try {
      if (!src.startsWith('data:')) name = decodeURIComponent(new URL(src).pathname.split('/').pop() || 'image');
    } catch { /* keep default */ }
    name = name.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'image';
    if (!/\.[a-z0-9]{2,5}$/i.test(name)) name += `.${I.EXT[type] || (type === 'image/gif' ? 'gif' : 'png')}`;
    return name;
  }

  async function fetchImage(src) {
    const res = await fetch(src, { credentials: 'omit', signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`The server answered with status ${res.status}.`);
    return res.blob();
  }

  async function loadFromUrl(src) {
    if (src.startsWith('blob:')) {
      notice('This image was made by the page itself (a blob: address), so the extension cannot open it. Save the image to your computer first, then drop it here.', 'warn');
      return;
    }
    notice('Opening the image…');
    try {
      const blob = await fetchImage(src);
      await addFiles([new File([blob], nameFromUrl(src, blob.type), { type: blob.type || 'image/png' })]);
      notice('');
    } catch (err) {
      let origin = null;
      try { const u = new URL(src); if (/^https?:$/.test(u.protocol)) origin = `${u.protocol}//${u.hostname}/*`; } catch { /* not a URL */ }
      const granted = origin ? await chrome.permissions.contains({ origins: [origin] }) : true;
      if (origin && !granted) {
        const host = new URL(src).hostname;
        const btn = EG.el('button', { class: 'eg-btn eg-btn-sm eg-btn-primary', type: 'button' }, `Allow access to ${host}`);
        btn.addEventListener('click', async () => {
          const ok = await chrome.permissions.request({ origins: [origin] }); // first await: needs the click
          if (ok) loadFromUrl(src);
          else notice('Access was not allowed. You can save the image and drop it here instead.', 'warn');
        });
        notice(`${host} does not let other sites download this image. Allow the extension to read images from ${host}?`, 'warn', btn);
      } else {
        notice(`Could not open this image: ${err.message || err}`, 'error');
      }
    }
  }

  // ---------------------------------------------------------------- start
  (async () => {
    const { settings: stored } = await chrome.storage.local.get('settings');
    Object.assign(settings, DEFAULTS, stored || {});
    writeControls();
    showMode(['size', 'percent', 'original'].includes(settings.mode) ? settings.mode : 'size');
    loaded = true;
    renderList();
    const params = new URLSearchParams(location.search);
    if (params.get('error') === 'too-large') notice('That image is embedded in the page and is too large to hand over. Save it and drop it here instead.', 'warn');
    const pendingId = params.get('pending');
    if (pendingId) {
      const key = `pending:${pendingId}`;
      const data = await chrome.storage.session.get(key);
      await chrome.storage.session.remove(key);
      if (data[key]?.src) await loadFromUrl(data[key].src);
      history.replaceState(null, '', location.pathname); // a reload should not repeat it
    }
  })();
})();
