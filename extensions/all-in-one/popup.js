'use strict';
/* Editgoo All-in-One popup (and full tab with ?full=1). Everything except "Web tools" runs here on the device. */
(() => {
  const $ = (id) => document.getElementById(id);
  const MAX_BYTES = 20 * 1024 * 1024;
  const say = (message) => { $('result').textContent = message; };

  if (new URLSearchParams(location.search).has('full')) {
    document.body.classList.replace('eg-popup', 'eg-page');
    $('full').hidden = true;
  }
  $('full').addEventListener('click', () => { void chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?full=1') }); });
  EG.tabs($('tabs'), () => say(''));

  // ---- text
  for (const item of EGCase.CASES) $('format').add(new Option(item.label, item.id));
  const count = () => {
    const c = EGCase.counts($('text').value);
    $('counts').textContent = `${c.words} words · ${c.characters} characters · ${c.lines} lines`;
  };
  $('text').addEventListener('input', count);
  $('convert').addEventListener('click', () => { $('text').value = EGCase.convert($('format').value, $('text').value); count(); });
  $('copy-text').addEventListener('click', () => { void EG.copy($('text').value); });
  count();

  // ---- units
  const units = EGUnits.CATEGORIES;
  for (const [key, value] of Object.entries(units)) $('unit-category').add(new Option(value.label, key));
  const convertUnits = () => {
    const value = $('unit-value').valueAsNumber;
    const result = Number.isFinite(value) ? EGUnits.convert($('unit-category').value, value, $('unit-from').value, $('unit-to').value) : NaN;
    $('unit-result').textContent = !Number.isFinite(value) ? 'Enter a number.' : Number.isFinite(result) ? String(Number(result.toPrecision(12))) : 'The result is too large.';
  };
  const unitChoices = () => {
    const choices = Object.entries(units[$('unit-category').value].units);
    for (const id of ['unit-from', 'unit-to']) $(id).replaceChildren(...choices.map(([key, [label]]) => new Option(label, key)));
    $('unit-to').selectedIndex = Math.min(1, choices.length - 1);
    convertUnits();
  };
  $('unit-category').addEventListener('change', unitChoices);
  for (const id of ['unit-from', 'unit-to', 'unit-value']) $(id).addEventListener('input', convertUnits);
  unitChoices();

  // ---- password
  const newPassword = () => {
    const length = $('password-length').valueAsNumber;
    const ok = Number.isInteger(length) && length >= 8 && length <= 128;
    $('copy-password').disabled = !ok;
    if (!ok) { $('password').textContent = ''; $('password-strength').textContent = 'Choose a length from 8 to 128.'; return; }
    const options = { length, symbols: $('password-symbols').checked };
    $('password').textContent = EGPassword.generate(options);
    $('password-strength').textContent = EGPassword.strength(EGPassword.entropyBits(options)).label;
  };
  for (const id of ['password-length', 'password-symbols']) $(id).addEventListener('change', newPassword);
  $('new-password').addEventListener('click', newPassword);
  $('copy-password').addEventListener('click', () => { void EG.copy($('password').textContent); });
  newPassword();

  // ---- QR code
  let matrix = null;
  const drawQr = () => {
    matrix = null;
    let note = 'Enter a link or text.';
    if ($('qr-text').value.trim()) {
      try {
        matrix = EGQR.make($('qr-text').value);
        EGQR.draw($('qr').getContext('2d'), matrix, { size: 200, margin: 4 });
        note = 'Ready to scan or save.';
      } catch (err) { note = err.message; }
    }
    $('qr').hidden = $('save-qr').disabled = !matrix;
    if (matrix) $('qr').hidden = false;
    $('qr-note').textContent = note;
  };
  $('qr-text').addEventListener('input', drawQr);
  $('save-qr').addEventListener('click', async () => { EG.download('qr-code.png', await EGQR.toPngBlob(matrix, { size: 1024, margin: 4 })); });

  // ---- screenshot of the visible part
  $('capture').addEventListener('click', async () => {
    try {
      const image = await chrome.tabs.captureVisibleTab({ format: 'png' });
      EG.download('screenshot.png', await (await fetch(image)).blob());
      say('Screenshot saved.');
    } catch { say('Chrome does not allow a screenshot here. Open the popup on a normal web page and try again.'); }
  });

  // ---- files
  let busy = false;
  async function withFile(inputId, button, run) {
    if (busy) return;
    const file = $(inputId).files[0];
    if (!file || !file.size || file.size > MAX_BYTES) { say('Choose a file up to 20 MB that is not empty.'); return; }
    busy = true;
    $(button).disabled = true;
    say('Working…');
    try {
      const { blob, name } = await run(file);
      EG.download(name, blob);
      say(`Saved ${name}.`);
    } catch (err) { say(err?.message || 'This file could not be processed.'); }
    busy = false;
    $(button).disabled = false;
  }
  const stem = (name) => name.replace(/\.[^.]*$/, '') || 'file';
  const loadPdfLib = () => (window.PDFLib ? Promise.resolve() : new Promise((resolve, reject) => {
    document.head.append(EG.el('script', { src: 'lib/pdf-lib.min.js', onload: resolve, onerror: () => reject(new Error('The PDF tool could not be loaded.')) }));
  }));
  $('rotate-pdf').addEventListener('click', () => withFile('pdf-file', 'rotate-pdf', async (file) => {
    await loadPdfLib();
    const bytes = new Uint8Array(await file.arrayBuffer());
    let pdf;
    try { pdf = await PDFLib.PDFDocument.load(bytes); } catch { throw new Error('This PDF is damaged or protected with a password.'); }
    if (pdf.getPageCount() > 100) throw new Error('Choose a PDF with at most 100 pages.');
    const pages = pdf.getPageIndices().map((index) => ({ id: String(index), src: 'input', index, rot: 90 }));
    const result = await EGPdfSave.build(PDFLib, [{ id: 'input', bytes }], pages);
    return { blob: new Blob([result.bytes], { type: 'application/pdf' }), name: `${stem(file.name)}-rotated.pdf` };
  }));
  $('resize-image').addEventListener('click', () => withFile('image-file', 'resize-image', async (file) => {
    const width = $('image-width').valueAsNumber;
    if (!Number.isInteger(width) || width < 1 || width > 4096) throw new Error('Enter a width from 1 to 4096 pixels.');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
    const { blob } = await EGImage.processImage(file, { mode: 'size', width, format: 'png' });
    return { blob, name: `${stem(file.name)}-${width}px.png` };
  }));

  // ---- website tools
  const LINKS = [
    ['Edit PDF', '/edit-pdf'], ['Merge PDF', '/tools/merge-pdf'], ['Remove Background', '/remove-background'],
    ['Image to Text', '/image-to-text'], ['Word Counter', '/word-counter'], ['All Editgoo tools', '/tools'],
  ];
  let recent = [];
  function renderLinks() {
    const query = $('search').value.trim().toLowerCase();
    const row = ([name, path]) => EG.el('li', {}, EG.el('a', { href: `https://www.editgoo.com${path}`, target: '_blank', rel: 'noopener noreferrer', onclick: () => {
      recent = [path, ...recent.filter((p) => p !== path)].slice(0, 3);
      void chrome.storage.local.set({ recentTools: recent });
      renderLinks();
    } }, name));
    $('tools').replaceChildren(...LINKS.filter(([name]) => name.toLowerCase().includes(query)).map(row));
    const opened = recent.map((path) => LINKS.find((link) => link[1] === path)).filter(Boolean);
    $('recent').replaceChildren(...opened.map(row));
    $('recent-box').hidden = !opened.length;
  }
  $('search').addEventListener('input', renderLinks);
  void chrome.storage.local.get('recentTools').then((data) => { if (Array.isArray(data.recentTools)) recent = data.recentTools; renderLinks(); });
})();
