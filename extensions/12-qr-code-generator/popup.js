'use strict';
// QR Code Generator popup (also used as a full tab with ?full=1 and as a small window with ?window=1).
// Only the style settings (colours, size, margin, error correction, logo) are saved. What you encode – text, links,
// Wi-Fi passwords, contact details – is never stored.
(() => {
  const P = window.EGPayload;
  const R = window.EGQR;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const isFull = params.has('full');
  const isWindow = params.has('window');
  if (isFull) document.body.classList.add('qr-full');
  if (isWindow) document.body.classList.add('qr-window');

  const DEFAULT_STYLE = { fg: '#000000', bg: '#ffffff', size: 512, margin: 4, ec: 'M', logo: null, logoScale: 0.2, mode: 'page' };
  const style = { ...DEFAULT_STYLE };
  let page = { url: '', title: '' };
  let logoImg = null;
  let current = null; // { payload: { text, name }, matrix }
  let loaded = false;

  const canvas = $('qr-canvas');
  const stage = document.querySelector('.qr-stage');
  const buttons = [$('dl-png'), $('dl-svg'), $('copy-png')];

  const saveStyle = () => { if (loaded) chrome.storage.local.set({ style: { ...style } }); };

  // ---------------------------------------------------------------- payload from the active panel
  function hostSlug(u) { try { return P.slug(new URL(u).hostname.replace(/^www\./, ''), 'page'); } catch { return 'page'; } }

  function currentPayload() {
    switch (style.mode) {
      case 'page':
        if (!page.url) throw new Error('The address of this page is not available. Use the URL tab instead.');
        return { text: page.url, name: `qr-${hostSlug(page.url)}` };
      case 'text':
        return { text: P.text($('text-input').value), name: 'qr-text' };
      case 'url': {
        const text = P.url($('url-input').value);
        return { text, name: `qr-${hostSlug(text)}` };
      }
      case 'wifi': {
        const ssid = $('wifi-ssid').value;
        const text = P.wifi({ ssid, password: $('wifi-pass').value, security: $('wifi-security').value, hidden: $('wifi-hidden').checked });
        return { text, name: `qr-wifi-${P.slug(ssid, 'network')}` };
      }
      case 'contact': {
        const c = {
          first: $('c-first').value, last: $('c-last').value, phone: $('c-phone').value, email: $('c-email').value,
          org: $('c-org').value, title: $('c-title').value, url: $('c-url').value, address: $('c-address').value,
        };
        return { text: P.vcard(c), name: `qr-contact-${P.slug([c.first, c.last].join(' ').trim() || c.org, 'card')}` };
      }
      default:
        throw new Error('Choose a QR code type.');
    }
  }

  // ---------------------------------------------------------------- rendering
  function showEmpty(message) {
    current = null;
    stage.classList.add('is-empty');
    $('qr-placeholder').hidden = false;
    $('qr-placeholder').textContent = message;
    $('qr-info').textContent = '';
    buttons.forEach((b) => { b.disabled = true; });
  }

  function renderWarnings() {
    const notes = [];
    const ratio = R.contrast(style.fg, style.bg);
    if (R.luminance(style.fg) > R.luminance(style.bg)) notes.push('Light code on a dark background: many phone cameras cannot read inverted QR codes.');
    else if (ratio < 3) notes.push(`Low contrast (${ratio.toFixed(1)}:1): use a darker code colour or a lighter background so phones can scan it.`);
    if (style.margin < 2) notes.push('A small margin can make the code hard to scan when it is placed next to other things.');
    $('qr-warning').hidden = !notes.length;
    $('qr-warning').textContent = notes.join(' ');
  }

  function render() {
    renderWarnings();
    let payload;
    try { payload = currentPayload(); } catch (err) { showEmpty(err.message); return; }
    let matrix;
    try { matrix = R.make(payload.text, style.ec, !!logoImg); } catch (err) { showEmpty(err.message); return; }
    current = { payload, matrix };
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const px = Math.round(176 * dpr);
    if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
    R.draw(canvas.getContext('2d'), matrix, { ...style, size: px, logo: logoImg });
    stage.classList.remove('is-empty');
    $('qr-placeholder').hidden = true;
    canvas.setAttribute('aria-label', `QR code for: ${payload.text.slice(0, 200)}`);
    const bytes = P.byteLength(payload.text);
    $('qr-info').textContent = `${bytes} byte${bytes === 1 ? '' : 's'} · ${matrix.count}×${matrix.count} modules · error correction ${matrix.level}`;
    buttons.forEach((b) => { b.disabled = false; });
  }

  const exportOpts = () => ({ ...style, size: Number(style.size), logo: logoImg, logoDataUrl: style.logo });

  async function pngBlob() {
    if (!current) throw new Error('Nothing to export yet.');
    return R.toPngBlob(current.matrix, exportOpts());
  }

  $('dl-png').addEventListener('click', async () => {
    try { EG.download(`${current.payload.name}.png`, await pngBlob()); EG.toast('PNG saved', 'ok'); } catch (err) { EG.toast(err.message, 'error'); }
  });
  $('dl-svg').addEventListener('click', () => {
    if (!current) return;
    EG.download(`${current.payload.name}.svg`, R.toSvg(current.matrix, exportOpts()), 'image/svg+xml');
    EG.toast('SVG saved', 'ok');
  });
  $('copy-png').addEventListener('click', async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob() })]);
      EG.toast('QR code copied as an image', 'ok');
    } catch {
      EG.toast('Could not copy the image. Use the PNG button instead.', 'error', 3200);
    }
  });

  // ---------------------------------------------------------------- style controls
  function writeStyleControls() {
    $('fg').value = style.fg; $('fg-hex').value = style.fg;
    $('bg').value = style.bg; $('bg-hex').value = style.bg;
    $('size').value = String(style.size);
    $('margin').value = String(style.margin);
    $('margin-value').textContent = `(${style.margin} module${style.margin === 1 ? '' : 's'})`;
    $('logo-size').value = String(Math.round(style.logoScale * 100));
    $('logo-size-value').textContent = `(${Math.round(style.logoScale * 100)}% of the width)`;
    const hasLogo = !!logoImg;
    $('ec').value = hasLogo ? 'H' : style.ec;
    $('ec').disabled = hasLogo;
    $('ec').title = hasLogo ? 'A logo hides part of the code, so the highest error correction (H) is used.' : '';
    $('logo-remove').hidden = !hasLogo;
    $('logo-thumb').hidden = !hasLogo;
    if (hasLogo) $('logo-thumb').src = style.logo;
    $('logo-size-field').hidden = !hasLogo;
    $('logo-hint').textContent = hasLogo ? 'Error correction is set to H while a logo is used. Test-scan before printing.' : 'PNG, JPG, WebP or SVG. You can also paste an image (Ctrl+V).';
  }

  function setColor(which, value) {
    const hex = String(value).trim().toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(hex)) return false;
    style[which] = hex;
    $(which).value = hex;
    $(`${which}-hex`).value = hex;
    saveStyle();
    render();
    return true;
  }
  for (const which of ['fg', 'bg']) {
    $(which).addEventListener('input', (e) => setColor(which, e.target.value));
    $(`${which}-hex`).addEventListener('input', (e) => {
      let v = e.target.value.trim();
      if (/^[0-9a-f]{6}$/i.test(v)) v = `#${v}`;
      setColor(which, v);
    });
    $(`${which}-hex`).addEventListener('change', (e) => { e.target.value = style[which]; });
  }
  $('size').addEventListener('change', (e) => { style.size = Number(e.target.value); saveStyle(); });
  $('ec').addEventListener('change', (e) => { style.ec = e.target.value; saveStyle(); render(); });
  $('margin').addEventListener('input', (e) => { style.margin = Number(e.target.value); writeStyleControls(); saveStyle(); render(); });
  $('logo-size').addEventListener('input', (e) => { style.logoScale = Number(e.target.value) / 100; writeStyleControls(); saveStyle(); render(); });

  // ---------------------------------------------------------------- logo
  const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('This image could not be opened.'));
    img.src = src;
  });

  /** Re-draws the chosen image as a PNG of at most 512 px (also turns SVG logos into plain pixels). */
  async function useLogoFile(file) {
    if (!file || !/^image\//.test(file.type)) { EG.toast('Choose an image file.', 'error'); return; }
    if (file.size > 10 * 1024 * 1024) { EG.toast('The image is larger than 10 MB.', 'error'); return; }
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const w = img.naturalWidth || 512;
      const h = img.naturalHeight || 512;
      const scale = Math.min(1, 512 / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * scale));
      c.height = Math.max(1, Math.round(h * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      style.logo = c.toDataURL('image/png');
      logoImg = await loadImage(style.logo);
      saveStyle();
      writeStyleControls();
      render();
      EG.toast('Logo added', 'ok');
    } catch (err) {
      EG.toast(err.message, 'error');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  $('logo-pick').addEventListener('click', () => $('logo-file').click());
  $('logo-file').addEventListener('change', (e) => { useLogoFile(e.target.files[0]); e.target.value = ''; });
  $('logo-remove').addEventListener('click', () => {
    style.logo = null;
    logoImg = null;
    saveStyle();
    writeStyleControls();
    render();
  });
  document.addEventListener('paste', (e) => {
    const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
    if (file) { e.preventDefault(); $('style-box').open = true; useLogoFile(file); }
  });
  $('style-box').addEventListener('dragover', (e) => e.preventDefault());
  $('style-box').addEventListener('drop', (e) => {
    e.preventDefault();
    const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith('image/'));
    if (file) useLogoFile(file);
  });

  // ---------------------------------------------------------------- content inputs
  document.querySelector('.eg-main').addEventListener('input', (e) => {
    if (e.target.closest('.qr-fields')) render();
  });
  $('wifi-show').addEventListener('click', () => {
    const show = $('wifi-pass').type === 'password';
    $('wifi-pass').type = show ? 'text' : 'password';
    $('wifi-show').setAttribute('aria-pressed', String(show));
    $('wifi-show').title = show ? 'Hide password' : 'Show password';
  });
  $('wifi-security').addEventListener('change', () => {
    $('wifi-pass').disabled = $('wifi-security').value === 'nopass';
    render();
  });
  $('wifi-hidden').addEventListener('change', render);

  $('open-tab').addEventListener('click', async () => {
    const q = new URLSearchParams({ full: '1', url: page.url, title: page.title });
    await chrome.tabs.create({ url: chrome.runtime.getURL(`popup.html?${q}`) });
    window.close();
  });

  // ---------------------------------------------------------------- start
  function showPage() {
    $('page-title').textContent = page.title || (page.url ? 'Current page' : 'No page address');
    $('page-url').textContent = page.url || 'Chrome does not share the address of this tab.';
  }

  const showTab = EG.tabs($('tabs'), (name) => {
    style.mode = name;
    saveStyle();
    render();
    const focusTarget = { text: 'text-input', url: 'url-input', wifi: 'wifi-ssid', contact: 'c-first' }[name];
    if (focusTarget && loaded) setTimeout(() => $(focusTarget).focus(), 0);
  });

  async function pageInfo(pending) {
    if (isFull) return { url: params.get('url') || '', title: params.get('title') || '' };
    if (pending?.mode === 'page') return { url: pending.text || '', title: pending.title || '' };
    let tab;
    if (isWindow) [tab] = await chrome.tabs.query({ active: true, windowType: 'normal' });
    else tab = await EG.activeTab();
    const url = tab?.url && !tab.url.startsWith(chrome.runtime.getURL('')) ? tab.url : '';
    return { url, title: url ? tab.title || '' : '' };
  }

  (async () => {
    const [{ style: stored }, { pending }] = await Promise.all([
      chrome.storage.local.get('style'),
      chrome.storage.session.get('pending'),
    ]);
    Object.assign(style, DEFAULT_STYLE, stored || {});
    const fresh = pending && Date.now() - pending.at < 60000 ? pending : null;
    if (pending) chrome.storage.session.remove('pending');
    page = await pageInfo(fresh);
    showPage();
    if (fresh?.mode === 'url') $('url-input').value = fresh.text;
    if (fresh?.mode === 'text') $('text-input').value = fresh.text;
    if (style.logo) {
      try { logoImg = await loadImage(style.logo); } catch { style.logo = null; logoImg = null; }
    }
    writeStyleControls();
    loaded = true;
    // Open on the current page unless the context menu asked for a link or a selection.
    showTab(['url', 'text'].includes(fresh?.mode) ? fresh.mode : 'page');
  })();
})();
