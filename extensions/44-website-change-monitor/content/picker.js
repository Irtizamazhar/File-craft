/* Section picker (injected on demand after js/monitor.js): the user clicks the part of the page to watch.
   The element's CSS selector and a short text preview go to the service worker for this tab. Only a temporary
   highlight and banner are added to the page, and removed afterwards. Esc cancels. */
(() => {
  if (window.__egSectionPicker) { window.__egSectionPicker.start(); return; }
  const M = self.Monitor;
  const Z = 2147483646;
  let box = null;
  let banner = null;
  let current = null;
  let active = false;

  const style = (el, css) => { for (const [k, v] of Object.entries(css)) el.style.setProperty(k, v, 'important'); return el; };
  function makeUi() {
    box = style(document.createElement('div'), { position: 'fixed', 'pointer-events': 'none', 'z-index': String(Z), border: '2px solid #f04457', background: 'rgba(240,68,87,.10)', 'border-radius': '4px', display: 'none' });
    banner = style(document.createElement('div'), {
      position: 'fixed', top: '12px', left: '50%', transform: 'translateX(-50%)', 'z-index': String(Z + 1), 'pointer-events': 'none', background: '#11182e', color: '#fff',
      font: '600 14px/1.4 "Segoe UI",system-ui,sans-serif', padding: '10px 16px', 'border-radius': '10px', 'box-shadow': '0 10px 28px rgba(0,0,0,.25)', 'max-width': '90vw',
    });
    document.documentElement.append(box, banner);
  }
  const say = (text, ok) => { banner.textContent = text; style(banner, { background: ok ? '#16813b' : '#11182e' }); };
  const cleanup = (ms) => setTimeout(() => { if (banner) banner.remove(); if (box) box.remove(); banner = box = null; }, ms);

  /** Short, stable CSS selector: an id if unique, else tag.class chains with :nth-of-type where needed. */
  function selectorFor(el) {
    const safe = (s) => /^[A-Za-z][\w-]*$/.test(s);
    if (el.id && safe(el.id) && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) return `#${CSS.escape(el.id)}`;
    const parts = [];
    for (let node = el; node && node.nodeType === 1 && node !== document.documentElement && parts.length < 7; node = node.parentElement) {
      if (node !== el && node.id && safe(node.id)) parts.unshift(`#${CSS.escape(node.id)}`);
      else {
        const classes = [...node.classList].filter((c) => safe(c) && !/^(active|hover|selected|focus|is-|js-)/.test(c)).slice(0, 2);
        let part = node.tagName.toLowerCase() + classes.map((c) => `.${CSS.escape(c)}`).join('');
        const parent = node.parentElement;
        if (parent) {
          const sameTag = [...parent.children].filter((c) => c.tagName === node.tagName);
          if (sameTag.length > 1 && [...parent.children].filter((c) => c.matches(part)).length > 1) part += `:nth-of-type(${sameTag.indexOf(node) + 1})`;
        }
        parts.unshift(part);
      }
      const sel = parts.join(' > ');
      try { if (document.querySelectorAll(sel).length === 1) return sel; } catch { /* keep going */ }
      if (parts[0].startsWith('#')) break;
    }
    return parts.join(' > ');
  }

  function onMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === box || el === banner || el === document.documentElement || el === document.body) return;
    current = el;
    const r = el.getBoundingClientRect();
    style(box, { display: 'block', left: `${r.left - 2}px`, top: `${r.top - 2}px`, width: `${r.width + 4}px`, height: `${r.height + 4}px` });
  }

  function onClick(e) {
    if (!active) return;
    e.preventDefault();
    e.stopPropagation();
    const el = current || e.target;
    const text = M.textOf(el);
    if (!text) { say('That part of the page has no text to watch. Pick another one, or press Esc.'); return; }
    const selector = selectorFor(el);
    const preview = text.replace(/\n/g, ' · ').slice(0, 140);
    stop();
    say('Section selected. Click the Editgoo Change Monitor icon to start watching it.', true);
    chrome.runtime.sendMessage({ type: 'picked', url: location.href, selector, preview, label: `${el.tagName.toLowerCase()}: ${preview.slice(0, 40)}` });
    cleanup(7000);
  }

  function onKey(e) { if (e.key === 'Escape') { stop(); say('Section picking cancelled.'); cleanup(1500); } }

  function stop() {
    active = false;
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    if (box) style(box, { display: 'none' });
  }

  function start() {
    if (!box || !box.isConnected) makeUi();
    active = true;
    say('Click the part of the page you want to watch. Press Esc to cancel.');
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
  }

  window.__egSectionPicker = { start, selectorFor };
  start();
})();
