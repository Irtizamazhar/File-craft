/* Editgoo Image to Text – drag-to-select overlay. Injected only after you choose "Select text on this page". Esc cancels.
   When you release the mouse, the overlay is removed, the page repaints, and the rectangle (CSS pixels of the
   viewport) is sent to the service worker, which captures the tab and crops it. */
(() => {
  'use strict';
  if (window.__egAreaActive) return;
  window.__egAreaActive = true;

  const host = document.createElement('div');
  host.id = 'editgoo-ocr-select';
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>
    .layer{position:fixed;inset:0;cursor:crosshair;background:rgba(17,24,46,.28);user-select:none}
    .box{position:fixed;border:2px solid #f04457;background:rgba(255,255,255,.08);box-shadow:0 0 0 99999px rgba(17,24,46,.28);display:none}
    .layer.dragging{background:transparent}
    .size{position:absolute;right:0;bottom:-26px;background:#11182e;color:#fff;border-radius:6px;padding:2px 7px;font:600 11px ui-monospace,Consolas,monospace;white-space:nowrap}
    .tip{position:fixed;top:14px;left:50%;transform:translateX(-50%);background:#fff;color:#11182e;border:1px solid #e8dfe5;border-radius:12px;padding:8px 14px;
      font:600 13px Inter,'Segoe UI',system-ui,sans-serif;box-shadow:0 12px 28px rgba(52,34,61,.2);pointer-events:none}
    .tip b{color:#d52e43}
  </style>
  <div class="layer"><div class="box"><span class="size"></span></div><div class="tip"><b>Editgoo</b> · Drag over the text to read · Esc to cancel</div></div>`;
  (document.body || document.documentElement).appendChild(host);

  const layer = shadow.querySelector('.layer');
  const box = shadow.querySelector('.box');
  const size = shadow.querySelector('.size');
  const tip = shadow.querySelector('.tip');
  let start = null;
  let rect = null;

  function finish(send) {
    window.removeEventListener('keydown', onKey, true);
    host.remove();
    window.__egAreaActive = false;
    if (!send) return;
    // Wait for two frames so the overlay is gone from the screen before the capture.
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      chrome.runtime.sendMessage({ cmd: 'area-selected', rect, viewport: { width: window.innerWidth, height: window.innerHeight } });
    }, 30)));
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  }

  layer.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    start = { x: e.clientX, y: e.clientY };
    layer.classList.add('dragging');
    tip.style.display = 'none';
  });
  layer.addEventListener('mousemove', (e) => {
    if (!start) return;
    const x = Math.min(start.x, e.clientX), y = Math.min(start.y, e.clientY);
    const w = Math.abs(e.clientX - start.x), h = Math.abs(e.clientY - start.y);
    rect = { x, y, width: w, height: h };
    Object.assign(box.style, { display: 'block', left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    size.textContent = `${Math.round(w)} × ${Math.round(h)}`;
  });
  layer.addEventListener('mouseup', () => {
    if (!start) return;
    start = null;
    if (!rect || rect.width < 5 || rect.height < 5) { // a click without dragging: try again
      box.style.display = 'none';
      layer.classList.remove('dragging');
      tip.style.display = '';
      tip.innerHTML = '<b>Editgoo</b> · Drag a bit further to select an area · Esc to cancel';
      return;
    }
    finish(true);
  });
  window.addEventListener('keydown', onKey, true);
})();
