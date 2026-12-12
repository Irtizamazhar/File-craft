/* Editgoo Color Picker – in-page bar. Injected (with js/color.js) only when you click "Pick a colour" in the popup.
   The native EyeDropper needs a click inside the page, so the bar asks for that click, then opens the eyedropper,
   saves the colour to the history (chrome.storage.local), copies the HEX code and shows HEX/RGB/HSL.
   The bar lives in a shadow root so page styles do not change it. */
(() => {
  'use strict';
  const HOST_ID = 'editgoo-color-picker-host';
  const C = self.EGColor;
  const existing = document.getElementById(HOST_ID);
  if (existing && window.__egColorPicker) { window.__egColorPicker.reset(); return; }
  if (existing) existing.remove();

  const PIPETTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 9-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12"/><path d="m18 9 .4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4 3.4-3.4a1 1 0 1 1 3 3z"/><path d="m2 22 .414-.414"/></svg>';
  const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>
    :host{all:initial}
    .bar{position:fixed;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:8px 8px 8px 12px;
      background:#fff;color:#11182e;border:1px solid #e8dfe5;border-radius:14px;box-shadow:0 14px 34px rgba(52,34,61,.22);
      font:13px/1.4 Inter,'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif;max-width:calc(100vw - 24px);box-sizing:border-box}
    .bar.hidden{visibility:hidden}
    .brand{display:flex;align-items:center;gap:6px;font-weight:800;color:#d52e43;white-space:nowrap}
    .brand svg{width:18px;height:18px}
    button{font:inherit;cursor:pointer}
    .go{background:#f04457;color:#fff;border:0;border-radius:9px;padding:8px 14px;font-weight:700;white-space:nowrap}
    .go:hover{background:#d52e43}
    .go:focus-visible,.code:focus-visible,.x:focus-visible{outline:3px solid #fc9ea7;outline-offset:2px}
    .x{display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:8px;background:transparent;color:#586074}
    .x:hover{background:#fcecef;color:#11182e}
    .x svg{width:16px;height:16px}
    .result{display:none;align-items:center;gap:8px}
    .bar.done .result{display:flex}
    .swatch{width:30px;height:30px;border-radius:8px;border:1px solid rgba(0,0,0,.12);flex:none}
    .code{border:1px solid #e8dfe5;background:#faf7f8;color:#11182e;border-radius:8px;padding:5px 8px;font:600 12px ui-monospace,'Cascadia Mono',Consolas,monospace;white-space:nowrap}
    .code:hover{border-color:#11182e}
    .msg{color:#586074;font-size:12px;white-space:nowrap}
    .msg.ok{color:#16813b;font-weight:700}
    .msg.err{color:#c8283c}
  </style>
  <div class="bar" role="dialog" aria-label="Editgoo Color Picker">
    <span class="brand">${PIPETTE}Editgoo</span>
    <div class="result">
      <span class="swatch"></span>
      <button class="code" data-format="hex" title="Copy HEX"></button>
      <button class="code" data-format="rgb" title="Copy RGB"></button>
      <button class="code" data-format="hsl" title="Copy HSL"></button>
    </div>
    <span class="msg"></span>
    <button class="go" type="button">Click here to pick a colour</button>
    <button class="x" type="button" title="Close (Esc)" aria-label="Close">${CLOSE}</button>
  </div>`;
  (document.body || document.documentElement).appendChild(host);

  const bar = shadow.querySelector('.bar');
  const go = shadow.querySelector('.go');
  const msg = shadow.querySelector('.msg');
  let current = null;
  let picking = false;

  const say = (text, cls = '') => { msg.textContent = text; msg.className = `msg ${cls}`; };

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
  }

  async function saveToHistory(hex) {
    const { history = [] } = await chrome.storage.local.get('history');
    const next = [{ hex, at: Date.now() }, ...history.filter((h) => h && h.hex !== hex)].slice(0, 30);
    await chrome.storage.local.set({ history: next });
  }

  function showResult(f) {
    current = f;
    bar.classList.add('done');
    shadow.querySelector('.swatch').style.background = f.hex;
    for (const btn of shadow.querySelectorAll('.code')) btn.textContent = f[btn.dataset.format];
    go.textContent = 'Pick another';
  }

  async function pick() {
    if (picking) return;
    if (!('EyeDropper' in window)) { say('This browser has no eyedropper (Chrome 95 or newer is needed).', 'err'); return; }
    picking = true;
    bar.classList.add('hidden'); // keep the bar out of the way while the eyedropper is open
    try {
      const result = await new window.EyeDropper().open();
      const f = C.formats(result.sRGBHex);
      if (!f) throw new Error('Unreadable colour');
      showResult(f);
      await saveToHistory(f.hex);
      say((await copy(f.hex)) ? `${f.hex} copied` : 'Saved to history', 'ok');
    } catch (err) {
      if (err?.name === 'AbortError') say('Cancelled. Click the button to try again.');
      else say('Could not pick a colour here.', 'err');
    } finally {
      picking = false;
      bar.classList.remove('hidden');
    }
  }

  function close() {
    document.removeEventListener('keydown', onKey, true);
    host.remove();
    delete window.__egColorPicker;
  }
  function onKey(e) {
    if (e.key === 'Escape' && !picking) close();
  }

  go.addEventListener('click', pick);
  shadow.querySelector('.x').addEventListener('click', close);
  shadow.querySelector('.result').addEventListener('click', async (e) => {
    const btn = e.target.closest('.code');
    if (!btn || !current) return;
    say((await copy(current[btn.dataset.format])) ? `${current[btn.dataset.format]} copied` : 'Copy failed', 'ok');
  });
  document.addEventListener('keydown', onKey, true);
  window.__egColorPicker = { reset() { say(''); go.focus(); }, close };
  go.focus();
})();
