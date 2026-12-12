/* Editgoo Smooth Scroll – content script.
   1. Smooth mouse-wheel scrolling (only on sites the user turned it on for): notched mouse-wheel events are replaced
      by an eased animation of the nearest scrollable element. Trackpads, Ctrl/Shift/Alt + wheel, horizontal scrolling
      and "reduce motion" users keep the browser's own scrolling.
   2. Auto scroll: scrolls at a steady speed (px/s) with a small floating control (pause, slower, faster, stop) and
      stops at the end of the page.
   Reads only its own settings from chrome.storage.local. Never reads page content. */
(() => {
  'use strict';
  if (window.__egSmoothScroll) return;

  const DEFAULTS = { stepSize: 100, animationTime: 400, acceleration: true, autoSpeed: 60, sites: {}, allSites: false };
  const SPEEDS = [10, 15, 20, 30, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500, 650, 800, 1000];
  const host = location.hostname || location.protocol.replace(':', '');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let settings = { ...DEFAULTS };
  let smoothActive = false;

  // ------------------------------------------------------------------ helpers
  const root = () => document.scrollingElement || document.documentElement;
  const isRoot = (el) => el === root() || el === document.documentElement || el === document.body;
  function rootLocked() {
    const html = getComputedStyle(document.documentElement).overflowY;
    const body = document.body ? getComputedStyle(document.body).overflowY : 'visible';
    return html === 'hidden' || html === 'clip' || ((html === 'visible') && (body === 'hidden' || body === 'clip'));
  }
  function maxScroll(el) {
    const box = isRoot(el) ? root() : el;
    return box.scrollHeight - box.clientHeight;
  }
  function scrollPos(el) { return isRoot(el) ? window.scrollY : el.scrollTop; }
  function canScroll(el, dy) {
    const pos = scrollPos(el);
    return dy > 0 ? pos < maxScroll(el) - 1 : pos > 0;
  }
  function scrollByPx(el, dx, dy) {
    if (isRoot(el)) window.scrollBy({ left: dx, top: dy, behavior: 'instant' });
    else el.scrollBy({ left: dx, top: dy, behavior: 'instant' });
  }
  const editable = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

  // ------------------------------------------------------------------ smooth wheel
  let lastTrackpadAt = 0;
  /** Classic notched mouse wheels send wheelDelta in multiples of 120 (or line/page deltas). Trackpads and
      free-spinning wheels send small or fractional pixel deltas: those keep the browser's own scrolling. */
  function isMouseWheel(e) {
    const now = performance.now();
    if (e.deltaMode !== 0) return true;
    const wd = e.wheelDeltaY;
    const fractional = !Number.isInteger(e.deltaY) || !Number.isInteger(e.deltaX);
    if (e.deltaX !== 0 || fractional || Math.abs(e.deltaY) < 50) { lastTrackpadAt = now; return false; }
    if (typeof wd === 'number' && wd !== 0 && Math.abs(wd) % 120 === 0) return true;
    return now - lastTrackpadAt > 1000;
  }

  function findScrollable(path, dy) {
    for (const node of path) {
      if (!(node instanceof Element)) continue;
      if (node === document.body || node === document.documentElement) break;
      const style = getComputedStyle(node);
      const oy = style.overflowY;
      if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && node.scrollHeight > node.clientHeight + 1) {
        if (canScroll(node, dy)) return node;
        if (style.overscrollBehaviorY === 'contain' || style.overscrollBehaviorY === 'none') return null;
      }
    }
    if (rootLocked()) return null;
    return canScroll(root(), dy) ? root() : null;
  }

  const queue = [];
  let target = null;
  let raf = 0;
  let carry = 0;
  let lastWheelAt = 0;
  let lastDir = 0;
  const ease = (t) => 1 - Math.pow(1 - t, 3); // ease-out cubic

  function step(now) {
    let dy = 0;
    for (let i = queue.length - 1; i >= 0; i--) {
      const item = queue[i];
      const t = Math.max(0, Math.min(1, (now - item.start) / Math.max(1, settings.animationTime))); // rAF time can precede the event
      const want = item.total * ease(t);
      dy += want - item.done;
      item.done = want;
      if (t >= 1) queue.splice(i, 1);
    }
    carry += dy;
    const whole = Math.trunc(carry);
    carry -= whole;
    if (whole && target) scrollByPx(target, 0, whole);
    if (queue.length) raf = requestAnimationFrame(step);
    else { raf = 0; carry = 0; }
  }

  function onWheel(e) {
    if (!smoothActive || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (reduceMotion.matches || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (!isMouseWheel(e)) return;
    const path = e.composedPath();
    if (path.some((n) => n instanceof Element && (n.tagName === 'EMBED' || n.tagName === 'OBJECT' || n.id === 'editgoo-auto-scroll'))) return;
    const dir = Math.sign(e.deltaY);
    const el = findScrollable(path, dir);
    if (!el) return; // nothing can scroll that way: let the browser handle it
    e.preventDefault();

    let notches = 1;
    if (e.deltaMode === 1) notches = Math.max(1, Math.round(Math.abs(e.deltaY) / 3));
    else if (e.deltaMode === 2) notches = Math.max(1, Math.abs(e.deltaY)) * 3;
    else notches = Math.max(1, Math.round(Math.abs(e.deltaY) / 100));
    let amount = dir * settings.stepSize * notches;

    const now = performance.now();
    if (el !== target || dir !== lastDir) { queue.length = 0; carry = 0; } // new target or direction: start fresh
    if (settings.acceleration && now - lastWheelAt < 120 && dir === lastDir) {
      const factor = Math.min(3, 1 + (120 - (now - lastWheelAt)) / 60);
      amount *= factor;
    }
    target = el;
    lastDir = dir;
    lastWheelAt = now;
    queue.push({ total: amount, done: 0, start: now });
    if (!raf) raf = requestAnimationFrame(step);
  }

  function setSmooth(on) {
    if (on === smoothActive) return;
    smoothActive = on;
    if (on) window.addEventListener('wheel', onWheel, { passive: false });
    else {
      window.removeEventListener('wheel', onWheel, { passive: false });
      queue.length = 0;
    }
  }

  function updateFromSettings() {
    const site = settings.sites?.[host];
    setSmooth(site === true || (settings.allSites === true && site !== false));
  }

  // ------------------------------------------------------------------ auto scroll
  const auto = { running: false, paused: false, speed: DEFAULTS.autoSpeed, el: null, raf: 0, last: 0, carry: 0, endSince: 0, host: null, ui: null };

  function findMainScroller() {
    const r = root();
    if (!rootLocked() && r.scrollHeight > r.clientHeight + 1) return r;
    let best = null;
    let bestArea = 0;
    const all = document.body ? document.body.getElementsByTagName('*') : [];
    for (let i = 0; i < all.length && i < 8000; i++) {
      const el = all[i];
      if (el.scrollHeight <= el.clientHeight + 40) continue;
      const oy = getComputedStyle(el).overflowY;
      if (oy !== 'auto' && oy !== 'scroll' && oy !== 'overlay') continue;
      const area = el.clientWidth * el.clientHeight;
      if (area > bestArea) { best = el; bestArea = area; }
    }
    return best || r;
  }

  function autoFrame(now) {
    if (!auto.running) return;
    const dt = Math.max(0, Math.min(100, now - auto.last));
    auto.last = now;
    if (!auto.paused) {
      auto.carry += (auto.speed * dt) / 1000;
      const px = Math.trunc(auto.carry);
      if (px >= 1) {
        auto.carry -= px;
        scrollByPx(auto.el, 0, px);
      }
      if (canScroll(auto.el, 1)) auto.endSince = 0;
      else if (!auto.endSince) auto.endSince = now;
      else if (now - auto.endSince > 1500) { stopAuto('end'); return; } // waits a moment for pages that load more
    }
    auto.raf = requestAnimationFrame(autoFrame);
  }

  function startAuto(speed) {
    if (Number.isFinite(speed) && speed > 0) auto.speed = clampSpeed(speed);
    else auto.speed = clampSpeed(settings.autoSpeed);
    auto.el = findMainScroller();
    auto.paused = false;
    auto.carry = 0;
    auto.endSince = 0;
    auto.last = performance.now();
    if (!auto.running) {
      auto.running = true;
      document.addEventListener('keydown', onAutoKey, true);
      auto.raf = requestAnimationFrame(autoFrame);
    }
    showUi();
    return status();
  }

  function stopAuto(reason) {
    if (!auto.running) return status();
    auto.running = false;
    cancelAnimationFrame(auto.raf);
    document.removeEventListener('keydown', onAutoKey, true);
    if (reason === 'end') flashUi('End of page');
    else removeUi();
    return status();
  }

  function pauseAuto(paused = !auto.paused) {
    auto.paused = paused;
    auto.last = performance.now();
    auto.endSince = 0;
    renderUi();
    return status();
  }

  const clampSpeed = (v) => Math.min(SPEEDS[SPEEDS.length - 1], Math.max(SPEEDS[0], Math.round(v)));
  function nudgeSpeed(dir) {
    const next = dir > 0 ? SPEEDS.find((v) => v > auto.speed) : [...SPEEDS].reverse().find((v) => v < auto.speed);
    setSpeed(next ?? auto.speed, true);
  }
  function setSpeed(speed, remember) {
    auto.speed = clampSpeed(speed);
    renderUi();
    if (remember) chrome.storage.local.set({ autoSpeed: auto.speed }).catch(() => {});
    return status();
  }

  function onAutoKey(e) {
    if (!auto.running || e.ctrlKey || e.metaKey || e.altKey || editable(e.target) || editable(document.activeElement)) return;
    let handled = true;
    if (e.key === 'Escape') stopAuto('key');
    else if (e.key === '+' || e.key === '=') nudgeSpeed(1);
    else if (e.key === '-' || e.key === '_') nudgeSpeed(-1);
    else if (e.key === ' ' || e.code === 'Space') pauseAuto();
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }

  // Floating control in a closed-off shadow root (page styles cannot leak in).
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    pause: ['M6 4h4v16H6z', 'M14 4h4v16h-4z'],
    play: ['M6 4l14 8-14 8z'],
    minus: ['M5 12h14'],
    plus: ['M5 12h14', 'M12 5v14'],
    stop: ['M18 6 6 18', 'm6 6 12 12'],
  };
  function icon(name) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of ICONS[name]) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.append(p);
    }
    return svg;
  }
  const UI_CSS = `
    :host{all:initial;position:fixed!important;right:18px!important;bottom:18px!important;z-index:2147483646!important}
    .bar{display:flex;align-items:center;gap:2px;padding:5px;border-radius:12px;background:#11182e;color:#fff;
      font:600 12px/1 "Segoe UI",system-ui,sans-serif;box-shadow:0 10px 28px rgba(17,24,46,.28);user-select:none}
    button{all:unset;display:grid;place-items:center;width:28px;height:28px;border-radius:8px;cursor:pointer;color:#fff}
    button:hover{background:rgba(255,255,255,.14)}
    button:focus-visible{outline:2px solid #fc9ea7;outline-offset:1px}
    button.stop:hover{background:#f04457}
    svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
    .play svg path,.pause svg path{fill:currentColor;stroke:none}
    .speed{min-width:58px;text-align:center;font-variant-numeric:tabular-nums}
    .speed small{display:block;font-size:9px;font-weight:600;opacity:.65;margin-top:2px;letter-spacing:.04em}
    .msg{padding:7px 12px}
    .dot{width:7px;height:7px;border-radius:50%;background:#f04457;margin:0 6px 0 5px}
    .paused .dot{background:#9aa1b2}`;

  function showUi() {
    if (!auto.host?.isConnected) {
      auto.host = document.createElement('div');
      auto.host.id = 'editgoo-auto-scroll';
      const shadow = auto.host.attachShadow({ mode: 'open' });
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(UI_CSS);
      shadow.adoptedStyleSheets = [sheet];
      auto.ui = document.createElement('div');
      auto.ui.className = 'bar';
      auto.ui.setAttribute('role', 'toolbar');
      auto.ui.setAttribute('aria-label', 'Editgoo auto scroll');
      shadow.append(auto.ui);
      auto.ui.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === 'pause') pauseAuto();
        else if (act === 'slower') nudgeSpeed(-1);
        else if (act === 'faster') nudgeSpeed(1);
        else if (act === 'stop') stopAuto('button');
      });
      document.documentElement.append(auto.host);
    }
    renderUi();
  }

  function button(act, label, iconName, extra = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.act = act;
    b.className = `${act} ${extra}`.trim();
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(icon(iconName));
    return b;
  }

  function renderUi() {
    if (!auto.ui || !auto.running) return;
    auto.ui.classList.toggle('paused', auto.paused);
    const speed = document.createElement('div');
    speed.className = 'speed';
    speed.setAttribute('aria-live', 'polite');
    speed.append(`${auto.speed} px/s`);
    const sub = document.createElement('small');
    sub.textContent = auto.paused ? 'PAUSED' : 'AUTO SCROLL';
    speed.append(sub);
    const dot = document.createElement('span');
    dot.className = 'dot';
    auto.ui.replaceChildren(
      dot,
      button('pause', auto.paused ? 'Resume (Space)' : 'Pause (Space)', auto.paused ? 'play' : 'pause', auto.paused ? 'play' : ''),
      button('slower', 'Slower (−)', 'minus'),
      speed,
      button('faster', 'Faster (+)', 'plus'),
      button('stop', 'Stop (Esc)', 'stop'),
    );
  }

  function flashUi(text) {
    if (!auto.ui) return;
    const msg = document.createElement('div');
    msg.className = 'msg';
    msg.textContent = text;
    auto.ui.replaceChildren(msg);
    setTimeout(() => { if (!auto.running) removeUi(); }, 1600);
  }

  function removeUi() {
    auto.host?.remove();
    auto.host = null;
    auto.ui = null;
  }

  function status() {
    return { smooth: smoothActive, auto: { running: auto.running, paused: auto.paused, speed: auto.speed }, host };
  }

  window.__egSmoothScroll = {
    status,
    startAuto,
    stopAuto: () => stopAuto('api'),
    toggleAuto: (speed) => (auto.running ? stopAuto('api') : startAuto(speed)),
    pauseAuto,
    setSpeed: (speed) => setSpeed(speed, false),
  };

  // ------------------------------------------------------------------ settings
  chrome.storage.local.get(DEFAULTS).then((data) => {
    settings = { ...DEFAULTS, ...data };
    if (!auto.running) auto.speed = clampSpeed(settings.autoSpeed);
    updateFromSettings();
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (key in DEFAULTS) settings[key] = newValue === undefined ? DEFAULTS[key] : newValue;
    }
    updateFromSettings();
  });
})();
