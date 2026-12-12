'use strict';
// Editgoo Image to Text: reads text from an image with the bundled Tesseract.js (WebAssembly, runs in a local web
// worker). Images come from a page selection (IndexedDB hand-off), a file, drag and drop, or the clipboard.
(async () => {
  const TESS = {
    workerPath: chrome.runtime.getURL('lib/tesseract/worker.min.js'),
    // Chrome 120+ always supports WebAssembly SIMD, so only the SIMD + LSTM build is bundled.
    corePath: chrome.runtime.getURL('lib/tesseract-core/tesseract-core-simd-lstm.wasm.js'),
    langPath: chrome.runtime.getURL('lib/lang'),
    gzip: true,
    workerBlobURL: false,
    cacheMethod: 'none',
  };
  const MAX_PIXELS = 16e6;

  const els = {
    file: EG.$('#file'), drop: EG.$('#drop'), empty: EG.$('#drop-empty'), preview: EG.$('#preview'), info: EG.$('#image-info'),
    langs: EG.$('#langs'), psm: EG.$('#psm'), enhance: EG.$('#enhance'), run: EG.$('#run'), progress: EG.$('#progress'),
    bar: EG.$('#bar'), status: EG.$('#status'), text: EG.$('#text'), meta: EG.$('#meta'), copy: EG.$('#copy'), save: EG.$('#save'),
  };

  let image = null; // { blob, width, height, scale, source }
  let worker = null;
  let workerLangs = '';
  let running = false;
  let again = false;
  let previewUrl = '';

  // ------------------------------------------------------------------ settings
  const prefs = await EG.store.get('ocrPrefs', {});
  const selected = new Set(EGLangs.normalize(await EG.store.get('langs', ['eng'])));
  for (const l of EGLangs.LANGS) {
    const input = EG.el('input', { type: 'checkbox', value: l.code });
    input.checked = selected.has(l.code);
    input.addEventListener('change', () => {
      const codes = EG.$$('input', els.langs).filter((i) => i.checked).map((i) => i.value);
      if (!codes.length) { input.checked = true; EG.toast('Choose at least one language', 'error'); return; }
      EG.store.set('langs', codes);
    });
    els.langs.append(EG.el('label', { class: 'oc-lang', 'data-lang': l.code }, input, l.name));
  }
  if (['3', '6', '7', '11'].includes(prefs.psm)) els.psm.value = prefs.psm;
  if (prefs.enhance === false) els.enhance.checked = false;
  const savePrefs = () => EG.store.set('ocrPrefs', { psm: els.psm.value, enhance: els.enhance.checked });
  els.psm.addEventListener('change', savePrefs);
  els.enhance.addEventListener('change', savePrefs);
  const langs = () => EGLangs.normalize(EG.$$('input', els.langs).filter((i) => i.checked).map((i) => i.value));

  // ------------------------------------------------------------------ progress
  const STATUS = {
    'loading tesseract core': 'Loading the OCR engine…',
    'initializing tesseract': 'Starting the OCR engine…',
    'loading language traineddata': 'Loading language data…',
    'loading language traineddata (from cache)': 'Loading language data…',
    'initializing api': 'Preparing…',
    'recognizing text': 'Reading text…',
  };
  function onProgress(m) {
    if (!m || !STATUS[m.status]) return;
    els.progress.hidden = false;
    els.bar.value = typeof m.progress === 'number' ? m.progress : 0;
    els.status.textContent = m.status === 'recognizing text' ? `Reading text… ${Math.round((m.progress || 0) * 100)}%` : STATUS[m.status];
  }

  async function getWorker(codes) {
    const key = codes.join('+');
    if (worker && workerLangs === key) return worker;
    if (worker) {
      try {
        await worker.reinitialize(codes, 1);
        workerLangs = key;
        return worker;
      } catch {
        await worker.terminate().catch(() => {});
        worker = null;
      }
    }
    worker = await Tesseract.createWorker(codes, 1, { ...TESS, logger: onProgress, errorHandler: (e) => console.warn('Editgoo OCR worker:', e) });
    workerLangs = key;
    return worker;
  }

  // ------------------------------------------------------------------ image
  /** Draws the image on white (transparent parts would read as black) and enlarges small text. */
  async function prepare(img) {
    const bmp = await createImageBitmap(img.blob);
    let s = 1;
    if (els.enhance.checked) {
      s = img.scale ? 2 / img.scale : (Math.max(bmp.width, bmp.height) < 2000 ? 2 : 1);
      s = Math.min(3, Math.max(1, s));
    }
    while (s > 1 && bmp.width * s * bmp.height * s > MAX_PIXELS) s = Math.max(1, s * 0.8);
    if (bmp.width * bmp.height > MAX_PIXELS * 2) {
      bmp.close();
      throw new Error('This image is too large. Crop it or use a smaller image.');
    }
    const w = Math.round(bmp.width * s);
    const h = Math.round(bmp.height * s);
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    return canvas.convertToBlob({ type: 'image/png' });
  }

  async function setImage(blob, { scale = 0, source = '' } = {}) {
    if (!blob || !/^image\//.test(blob.type || 'image/png')) { EG.toast('That is not an image file', 'error'); return; }
    let bmp;
    try {
      bmp = await createImageBitmap(blob);
    } catch {
      EG.toast('Chrome cannot open this image. Try PNG or JPG.', 'error', 4000);
      return;
    }
    image = { blob, width: bmp.width, height: bmp.height, scale, source };
    bmp.close();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    els.preview.src = previewUrl;
    els.preview.hidden = false;
    els.empty.hidden = true;
    els.drop.classList.add('has-image');
    els.info.textContent = `${image.width} × ${image.height} px${source ? ` · ${source}` : ''}`;
    els.run.disabled = false;
    run();
  }

  // ------------------------------------------------------------------ OCR
  async function run() {
    if (!image) return;
    if (running) { again = true; return; }
    running = true;
    again = false;
    els.run.disabled = true;
    els.meta.textContent = '';
    els.progress.hidden = false;
    els.bar.value = 0;
    els.status.textContent = 'Starting…';
    const codes = langs();
    const started = performance.now();
    try {
      const input = await prepare(image);
      const w = await getWorker(codes);
      // debug_file: Tesseract's informational messages ("Estimating resolution as …") would otherwise go to the console.
      await w.setParameters({ tessedit_pageseg_mode: els.psm.value, preserve_interword_spaces: '1', debug_file: '/dev/null' });
      const { data } = await w.recognize(input);
      const text = (data.text || '').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
      els.text.value = text;
      const rtl = codes.every((c) => EGLangs.LANGS.find((l) => l.code === c).rtl);
      els.text.dir = rtl ? 'rtl' : 'auto';
      const words = text ? text.split(/\s+/).length : 0;
      const secs = ((performance.now() - started) / 1000).toFixed(1);
      els.meta.textContent = text
        ? `${EGLangs.names(codes).join(' + ')} · ${words} word${words === 1 ? '' : 's'} · confidence ${Math.round(data.confidence || 0)}% · ${secs} s`
        : `No text found (${EGLangs.names(codes).join(' + ')}). Try another language, the "A single line" layout, or a larger selection.`;
      document.body.dataset.result = text ? 'text' : 'empty';
      els.status.textContent = 'Done';
      els.bar.value = 1;
      setTimeout(() => { if (!running) els.progress.hidden = true; }, 800);
    } catch (err) {
      console.warn('Editgoo OCR:', err);
      els.status.textContent = `Could not read the image: ${err?.message || err}`;
      document.body.dataset.result = 'error';
      if (worker) { await worker.terminate().catch(() => {}); worker = null; workerLangs = ''; }
    } finally {
      running = false;
      els.run.disabled = !image;
      updateButtons();
      if (again) run();
    }
  }

  function updateButtons() {
    const has = Boolean(els.text.value.trim());
    els.copy.disabled = !has;
    els.save.disabled = !has;
  }

  // ------------------------------------------------------------------ inputs
  els.run.addEventListener('click', run);
  EG.$('#choose').addEventListener('click', () => els.file.click());
  els.file.addEventListener('change', () => {
    const f = els.file.files[0];
    if (f) setImage(f, { source: f.name });
    els.file.value = '';
  });

  els.drop.addEventListener('dragover', (e) => { e.preventDefault(); els.drop.classList.add('over'); });
  els.drop.addEventListener('dragleave', () => els.drop.classList.remove('over'));
  els.drop.addEventListener('drop', (e) => {
    e.preventDefault();
    els.drop.classList.remove('over');
    const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/'));
    if (f) setImage(f, { source: f.name }); else EG.toast('Drop an image file', 'error');
  });

  document.addEventListener('paste', (e) => {
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
    if (!f) return; // normal text paste (for example into the text box)
    e.preventDefault();
    setImage(f, { source: 'pasted image' });
  });

  EG.$('#paste').addEventListener('click', async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) { setImage(await item.getType(type), { source: 'pasted image' }); return; }
      }
      EG.toast('There is no image on the clipboard', 'error');
    } catch {
      EG.toast('Chrome blocked clipboard access. Press Ctrl+V on this page instead.', 'error', 4000);
    }
  });

  // ------------------------------------------------------------------ output
  els.text.addEventListener('input', updateButtons);
  els.copy.addEventListener('click', async () => {
    if (await EG.copy(els.text.value)) EG.toast('Text copied', 'ok');
    else EG.toast('Copy failed: select the text and press Ctrl+C', 'error');
  });
  els.save.addEventListener('click', () => {
    const d = new Date();
    const p2 = (n) => String(n).padStart(2, '0');
    EG.download(`editgoo-ocr-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.txt`, `${els.text.value}\n`);
  });
  window.addEventListener('pagehide', () => { worker?.terminate(); });

  // ------------------------------------------------------------------ hand-off from a page selection
  const id = new URLSearchParams(location.search).get('id');
  if (id) {
    const rec = await EGImages.get(id).catch(() => null);
    if (rec?.blob) {
      await setImage(rec.blob, { scale: rec.scale || 1, source: rec.url ? `selected on ${EG.hostname(rec.url)}` : 'page selection' });
      EGImages.remove(id).catch(() => {});
    } else {
      els.info.textContent = 'That selection is no longer available. Select the text again, or open an image.';
    }
  }
  document.body.dataset.ready = 'yes';
})();
