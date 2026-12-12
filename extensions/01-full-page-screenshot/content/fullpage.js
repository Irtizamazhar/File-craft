/* Editgoo Screenshot – helpers for full-page capture, called step by step by the service worker.
   prepare(): hides scrollbars and smooth scrolling, measures the page. scrollTo(y): scrolls and waits for paint.
   hideFixed(): hides fixed/sticky elements after the first screen so they do not repeat. restore(): undoes it all. */
(() => {
  'use strict';
  if (window.__egShot) return;
  const STYLE_ID = 'editgoo-shot-style';
  let hidden = [];
  let start = null;

  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  window.__egShot = {
    async prepare() {
      start = { x: window.scrollX, y: window.scrollY };
      if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = 'html,body{scroll-behavior:auto!important;scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}';
        (document.head || document.documentElement).appendChild(style);
      }
      await frame();
      const el = document.scrollingElement || document.documentElement;
      return {
        width: window.innerWidth,
        height: window.innerHeight,
        total: Math.max(el.scrollHeight, document.body ? document.body.scrollHeight : 0, window.innerHeight),
        dpr: window.devicePixelRatio || 1,
      };
    },
    async scrollTo(y) {
      window.scrollTo({ left: 0, top: y, behavior: 'instant' });
      await frame();
      await wait(120); // give lazy images and scroll effects a moment
      await frame();
      return window.scrollY;
    },
    hideFixed() {
      for (const el of document.querySelectorAll('body *')) {
        const pos = getComputedStyle(el).position;
        if ((pos === 'fixed' || pos === 'sticky') && el.style.visibility !== 'hidden') {
          hidden.push([el, el.style.getPropertyValue('visibility'), el.style.getPropertyPriority('visibility')]);
          el.style.setProperty('visibility', 'hidden', 'important');
        }
      }
      return hidden.length;
    },
    restore() {
      for (const [el, value, priority] of hidden) {
        if (value) el.style.setProperty('visibility', value, priority); else el.style.removeProperty('visibility');
      }
      hidden = [];
      document.getElementById(STYLE_ID)?.remove();
      if (start) window.scrollTo({ left: start.x, top: start.y, behavior: 'instant' });
      delete window.__egShot;
      return true;
    },
  };
})();
