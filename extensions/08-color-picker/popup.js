'use strict';
// Color Picker popup: start the in-page eyedropper bar, show/convert colours, history (last 30), page palette.
(() => {
  const C = window.EGColor;
  const $ = (id) => document.getElementById(id);
  const MAX_HISTORY = 30;
  let history = [];
  let current = null; // formats object
  let palette = [];

  async function copy(text, label = text) {
    if (!text) return;
    if (await EG.copy(text)) EG.toast(`Copied ${label}`, 'ok');
    else EG.toast('Could not copy', 'error');
  }

  // ---------------------------------------------------------------- current colour
  function showColor(f) {
    current = f;
    $('swatch').style.background = f ? f.hex : '#fff';
    $('code-hex').textContent = f ? f.hex : '';
    $('code-rgb').textContent = f ? f.rgb : '';
    $('code-hsl').textContent = f ? f.hsl : '';
    if (f) $('color-native').value = f.hex.toLowerCase();
    for (const chip of document.querySelectorAll('.cp-chip')) chip.classList.toggle('is-current', !!f && chip.dataset.hex === f.hex);
  }
  for (const id of ['code-hex', 'code-rgb', 'code-hsl']) $(id).addEventListener('click', (e) => copy(e.currentTarget.textContent));

  async function addToHistory(hex) {
    history = [{ hex, at: Date.now() }, ...history.filter((h) => h.hex !== hex)].slice(0, MAX_HISTORY);
    await chrome.storage.local.set({ history });
    renderHistory();
  }

  $('color-input').addEventListener('input', (e) => {
    const f = C.formats(e.target.value);
    e.target.classList.toggle('cp-bad', !f && !!e.target.value.trim());
    if (f) showColor(f);
  });
  $('color-input').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const f = C.formats(e.target.value);
    if (!f) { EG.toast('Type a colour like #F04457, rgb(240, 68, 87) or hsl(353, 85%, 60%).', 'error', 3200); return; }
    showColor(f);
    addToHistory(f.hex);
  });
  $('color-native').addEventListener('change', (e) => {
    const f = C.formats(e.target.value);
    if (f) { showColor(f); addToHistory(f.hex); }
  });

  // ---------------------------------------------------------------- eyedropper (in-page bar)
  $('pick').addEventListener('click', async () => {
    const tab = await EG.activeTab();
    if (!tab || !EG.canScript(tab.url)) {
      EG.toast('Chrome does not allow extensions on this page. Open a normal web page and try again.', 'error', 3600);
      return;
    }
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['js/color.js', 'content/picker.js'] });
      window.close(); // the popup must close so the click on the page can start the eyedropper
    } catch {
      EG.toast('This page cannot be used. Try reloading it.', 'error', 3200);
    }
  });

  // ---------------------------------------------------------------- history
  function renderHistory() {
    const grid = $('history');
    $('history-clear').disabled = !history.length;
    $('history-count').textContent = history.length ? `${history.length} of ${MAX_HISTORY} colours. Click to view, hover to delete.` : '';
    if (!history.length) {
      grid.replaceChildren(EG.el('div', { class: 'eg-empty' }, 'Colours you pick appear here.'));
      return;
    }
    grid.replaceChildren(...history.map((item) => {
      const chip = EG.el('div', {
        class: `cp-chip${current && current.hex === item.hex ? ' is-current' : ''}`,
        role: 'button', tabindex: '0', title: item.hex, 'aria-label': `Colour ${item.hex}`,
        dataset: { hex: item.hex }, style: { background: item.hex },
      });
      chip.append(EG.el('button', { class: 'cp-del', type: 'button', title: 'Delete', 'aria-label': `Delete ${item.hex}`, dataset: { del: item.hex } }, '×'));
      return chip;
    }));
  }
  $('history').addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      history = history.filter((h) => h.hex !== del.dataset.del);
      await chrome.storage.local.set({ history });
      renderHistory();
      return;
    }
    const chip = e.target.closest('.cp-chip');
    if (chip) showColor(C.formats(chip.dataset.hex));
  });
  $('history').addEventListener('keydown', (e) => {
    const chip = e.target.closest('.cp-chip');
    if (!chip) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showColor(C.formats(chip.dataset.hex)); }
    if (e.key === 'Delete') chip.querySelector('.cp-del').click();
  });
  $('history-clear').addEventListener('click', async () => {
    history = [];
    await chrome.storage.local.set({ history });
    renderHistory();
    EG.toast('History cleared', 'ok');
  });

  // ---------------------------------------------------------------- page palette
  /** Runs in the page: computed colours of rendered elements, weighted by size. Returns [{ rgb: [r,g,b], weight }]. */
  function collectPageColors() {
    const weights = new Map();
    const probe = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
    const cache = new Map();
    const toRgb = (value) => {
      if (!value || value === 'none' || value === 'transparent' || value.startsWith('url(')) return null;
      if (cache.has(value)) return cache.get(value);
      let out = null;
      const m = /^rgba?\(([^)]+)\)$/.exec(value);
      if (m) {
        const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        if (p.length >= 3 && (p.length < 4 || p[3] > 0.1)) out = [Math.round(p[0]), Math.round(p[1]), Math.round(p[2])];
      } else {
        // other colour spaces (oklch, lab, color()): let the canvas convert to sRGB
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = '#000';
        probe.fillStyle = value;
        probe.fillRect(0, 0, 1, 1);
        const d = probe.getImageData(0, 0, 1, 1).data;
        if (d[3] > 25) out = [d[0], d[1], d[2]];
      }
      cache.set(value, out);
      return out;
    };
    const add = (value, weight) => {
      const rgb = toRgb(value);
      if (!rgb || !(weight > 0)) return;
      const key = rgb.join(',');
      weights.set(key, (weights.get(key) || 0) + weight);
    };
    const all = document.querySelectorAll('html, body, body *');
    let seen = 0;
    for (const el of all) {
      if (seen++ > 8000) break;
      if (el.id === 'editgoo-color-picker-host') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      const size = Math.sqrt(Math.min(rect.width * rect.height, 4e6));
      add(cs.backgroundColor, size);
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (hasText) add(cs.color, 10 + size * 0.5);
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        if (parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none') add(cs[`border${side}Color`], 3 + size * 0.05);
      }
      if (el instanceof SVGElement) { add(cs.fill, size * 0.5); add(cs.stroke, size * 0.2); }
    }
    return [...weights.entries()].map(([key, weight]) => ({ rgb: key.split(',').map(Number), weight }));
  }

  function renderPalette() {
    const box = $('palette');
    $('palette-actions').hidden = !palette.length;
    if (!palette.length) { box.replaceChildren(); return; }
    box.replaceChildren(...palette.map((c) => EG.el('button', {
      class: 'cp-pal', type: 'button', title: `${c.hex} – click to view`, dataset: { hex: c.hex },
      style: { background: c.hex, color: C.textOn(c.rgb) },
    }, c.hex, EG.el('span', {}, `${c.share < 1 ? '<1' : Math.round(c.share)}%`))));
  }

  $('extract').addEventListener('click', async () => {
    const tab = await EG.activeTab();
    if (!tab || !EG.canScript(tab.url)) {
      EG.toast('Chrome does not allow extensions on this page.', 'error', 3200);
      return;
    }
    $('extract').disabled = true;
    try {
      const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: collectPageColors });
      palette = C.cluster(result || [], { max: 12 });
      renderPalette();
      if (!palette.length) $('palette').replaceChildren(EG.el('div', { class: 'eg-empty' }, 'No colours found on this page.'));
    } catch {
      EG.toast('Could not read this page. Try reloading it.', 'error', 3200);
    } finally {
      $('extract').disabled = false;
    }
  });
  $('palette').addEventListener('click', (e) => {
    const btn = e.target.closest('.cp-pal');
    if (btn) { showColor(C.formats(btn.dataset.hex)); copy(btn.dataset.hex); }
  });
  $('copy-css').addEventListener('click', () => copy(C.toCss(palette), 'CSS variables'));
  $('copy-json').addEventListener('click', () => copy(C.toJson(palette), 'JSON'));
  $('save-json').addEventListener('click', () => {
    EG.download(`palette-${EG.today()}.json`, C.toJson(palette), 'application/json');
  });

  // ---------------------------------------------------------------- start
  EG.tabs($('tabs'));
  chrome.storage.local.get('history').then((data) => {
    history = Array.isArray(data.history) ? data.history.filter((h) => h && C.parse(h.hex)) : [];
    showColor(history.length ? C.formats(history[0].hex) : C.formats('#F04457'));
    renderHistory();
  });
})();
