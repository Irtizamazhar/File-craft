/* Element picker (injected on demand after js/price.js): the user clicks the price on the page.
   The chosen element's CSS selector and price go to the service worker for this tab; nothing on the page changes
   except a temporary highlight and banner, removed afterwards. Esc cancels. */
(() => {
  if (window.__egPricePicker) { window.__egPricePicker.start(); return; }
  const P = self.PriceTools;
  const Z = 2147483646;
  let box = null;
  let banner = null;
  let current = null;
  let active = false;

  const style = (el, css) => { for (const [k, v] of Object.entries(css)) el.style.setProperty(k, v, 'important'); return el; };

  function makeUi() {
    box = style(document.createElement('div'), { position: 'fixed', 'pointer-events': 'none', 'z-index': String(Z), border: '2px solid #f04457', background: 'rgba(240,68,87,.12)', 'border-radius': '4px', display: 'none' });
    banner = style(document.createElement('div'), {
      position: 'fixed', top: '12px', left: '50%', transform: 'translateX(-50%)', 'z-index': String(Z + 1), 'pointer-events': 'none', background: '#11182e', color: '#fff',
      font: '600 14px/1.4 "Segoe UI",system-ui,sans-serif', padding: '10px 16px', 'border-radius': '10px', 'box-shadow': '0 10px 28px rgba(0,0,0,.25)', 'max-width': '90vw',
    });
    document.documentElement.append(box, banner);
  }

  const say = (text, ok) => { banner.textContent = text; style(banner, { background: ok ? '#16813b' : '#11182e' }); };

  /** Short, stable CSS selector: an id if unique, else tag.class chains with :nth-of-type where needed. */
  function selectorFor(el) {
    const safe = (s) => /^[A-Za-z][\w-]*$/.test(s);
    if (el.id && safe(el.id) && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) return `#${CSS.escape(el.id)}`;
    const parts = [];
    for (let node = el; node && node.nodeType === 1 && node !== document.documentElement && parts.length < 7; node = node.parentElement) {
      if (node !== el && node.id && safe(node.id)) { parts.unshift(`#${CSS.escape(node.id)}`); }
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
    if (!el || el === box || el === banner) return;
    current = el;
    const r = el.getBoundingClientRect();
    style(box, { display: 'block', left: `${r.left - 2}px`, top: `${r.top - 2}px`, width: `${r.width + 4}px`, height: `${r.height + 4}px` });
  }

  function onClick(e) {
    if (!active) return;
    e.preventDefault();
    e.stopPropagation();
    const el = current || e.target;
    const text = String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const price = P.parsePrice(text);
    if (!price || !(price.amount > 0) || text.length > 60) { say('That element does not look like a price. Click the price itself, or press Esc to cancel.'); return; }
    const selector = selectorFor(el);
    stop();
    say(`Price selected: ${P.formatMoney(price.amount, price.currency)}. Click the Editgoo Price Tracker icon to save it.`, true);
    chrome.runtime.sendMessage({ type: 'picked', url: location.href, selector, price: price.amount, currency: price.currency, text });
    setTimeout(() => { banner && banner.remove(); box && box.remove(); banner = box = null; }, 7000);
  }

  function onKey(e) { if (e.key === 'Escape') { stop(); say('Price picking cancelled.'); setTimeout(() => { banner && banner.remove(); box && box.remove(); banner = box = null; }, 1500); } }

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
    say('Click the price you want to track. Press Esc to cancel.');
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
  }

  window.__egPricePicker = { start, selectorFor };
  start();
})();
