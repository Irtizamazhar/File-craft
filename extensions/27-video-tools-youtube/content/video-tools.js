/* Editgoo Video Tools – content script for www.youtube.com.
   Speed (0.25x–16x, remembered default, on-page keys [ ] \), loop, CSS toggles to hide comments / Shorts /
   recommendations / home feed, cinema mode (dims everything around the player) and a PNG screenshot of the current
   frame. It never downloads, saves or sends the video itself, and it reads no page content. */
(() => {
  'use strict';
  if (window.__egVideoTools) return;

  const S = self.EGYT;
  const DEFAULTS = { speed: 1, rememberSpeed: true, loop: false, hideComments: false, hideShorts: false, hideRelated: false, hideHome: false, cinema: false, keys: true };
  const MIN = 0.25;
  const MAX = 16;
  const OFF = { ...DEFAULTS, keys: false, rememberSpeed: false }; // signed out of Editgoo, or not activated (see ui/account.js)
  let saved = { ...DEFAULTS };
  let account = null;
  let settings = { ...OFF };
  const allowed = () => account?.authenticated === true && account.active === true && Date.now() - account.checked < 7 * 24 * 3600000;
  let desired = 1;
  let lastLoad = 0;
  let styleEl = null;

  const clamp = (v) => Math.min(MAX, Math.max(MIN, Math.round(Number(v) * 100) / 100));
  const first = (list) => { for (const sel of list) { const el = document.querySelector(sel); if (el) return el; } return null; };
  const findVideo = () => first(S.video);
  const findPlayer = () => first(S.player);
  const editable = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

  // ---------------------------------------------------------------- styles (hide toggles + cinema)
  function css() {
    const rules = [];
    const map = { comments: S.hide.comments, shorts: S.hide.shorts, related: S.hide.related, home: S.hide.home };
    for (const [token, list] of Object.entries(map)) rules.push(`html[data-egyt~="${token}"] :is(${list.join(', ')}){display:none!important}`);
    rules.push('#editgoo-cinema{position:fixed;pointer-events:none;z-index:2147483000;box-shadow:0 0 0 200vmax rgba(0,0,0,.9);border-radius:4px;transition:opacity .2s;opacity:0}');
    rules.push('#editgoo-cinema.on{opacity:1}');
    rules.push('#editgoo-speed-badge{position:fixed;z-index:2147483001;pointer-events:none;background:rgba(17,24,46,.88);color:#fff;font:700 15px/1 "Segoe UI",Roboto,Arial,sans-serif;padding:8px 11px;border-radius:9px;transition:opacity .25s;opacity:0}');
    rules.push('#editgoo-speed-badge.on{opacity:1}');
    return rules.join('\n');
  }
  function applyClasses() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'editgoo-video-tools';
      styleEl.textContent = css();
    }
    if (!styleEl.isConnected) (document.head || document.documentElement).append(styleEl);
    const tokens = [settings.hideComments && 'comments', settings.hideShorts && 'shorts', settings.hideRelated && 'related', settings.hideHome && 'home'].filter(Boolean);
    if (tokens.length) document.documentElement.setAttribute('data-egyt', tokens.join(' '));
    else document.documentElement.removeAttribute('data-egyt');
  }

  // ---------------------------------------------------------------- speed and loop
  function setRate(video, rate) {
    if (!video) return;
    try { video.playbackRate = rate; } catch { /* outside the browser's range */ }
  }
  function applyToVideo() {
    const v = findVideo();
    if (!v || !allowed()) return;
    if (Math.abs(v.playbackRate - desired) > 0.001) setRate(v, desired);
    if (v.loop !== !!settings.loop) v.loop = !!settings.loop;
  }
  function setSpeed(speed, { save = true, badge = false } = {}) {
    desired = clamp(speed);
    setRate(findVideo(), desired);
    if (save && settings.rememberSpeed) chrome.storage.local.set({ speed: desired }).catch(() => {});
    if (badge) showBadge(`${desired}×`);
    return status();
  }

  // Media events do not bubble: listen in the capture phase on the document.
  document.addEventListener('loadstart', () => { lastLoad = performance.now(); }, true);
  document.addEventListener('loadedmetadata', () => { lastLoad = performance.now(); applyToVideo(); }, true);
  document.addEventListener('play', () => applyToVideo(), true);
  document.addEventListener('ratechange', (e) => {
    const v = e.target;
    if (!allowed() || !(v instanceof HTMLMediaElement) || v !== findVideo()) return;
    const rate = v.playbackRate;
    if (Math.abs(rate - desired) < 0.001) return;
    if (performance.now() - lastLoad < 1500) { setRate(v, desired); return; } // the site reset the speed for a new video
    desired = clamp(rate); // the user picked a speed in YouTube's own menu
    if (settings.rememberSpeed) chrome.storage.local.set({ speed: desired }).catch(() => {});
  }, true);
  // YouTube is a single-page app: a new video loads without a page load.
  window.addEventListener('yt-navigate-finish', () => {
    lastLoad = performance.now();
    if (settings.rememberSpeed) desired = clamp(settings.speed);
    applyToVideo();
    if (settings.cinema) startCinema();
  });

  // ---------------------------------------------------------------- on-page keys
  document.addEventListener('keydown', (e) => {
    if (!settings.keys || e.ctrlKey || e.metaKey || e.altKey || editable(e.target) || editable(document.activeElement)) return;
    if (!findVideo()) return;
    let next = null;
    if (e.key === ']') next = desired + 0.25;
    else if (e.key === '[') next = desired - 0.25;
    else if (e.key === '\\') next = 1;
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    setSpeed(next, { badge: true });
  }, true);

  let badgeEl = null;
  let badgeTimer = 0;
  function showBadge(text) {
    if (!badgeEl) { badgeEl = document.createElement('div'); badgeEl.id = 'editgoo-speed-badge'; badgeEl.setAttribute('role', 'status'); }
    if (!badgeEl.isConnected) document.documentElement.append(badgeEl);
    const r = findPlayer()?.getBoundingClientRect();
    badgeEl.style.left = `${Math.max(8, (r?.left || 0) + 14)}px`;
    badgeEl.style.top = `${Math.max(8, (r?.top || 0) + 14)}px`;
    badgeEl.textContent = text;
    badgeEl.classList.add('on');
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => badgeEl.classList.remove('on'), 900);
  }

  // ---------------------------------------------------------------- cinema mode
  let cut = null;
  let cinemaRaf = 0;
  let weMadeTheater = false;
  function cinemaFrame() {
    const p = findPlayer();
    const r = p?.getBoundingClientRect();
    if (r && r.width > 50 && r.height > 50) {
      Object.assign(cut.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      cut.classList.add('on');
    } else cut.classList.remove('on');
    cinemaRaf = requestAnimationFrame(cinemaFrame);
  }
  function startCinema() {
    if (!cut) { cut = document.createElement('div'); cut.id = 'editgoo-cinema'; cut.setAttribute('aria-hidden', 'true'); }
    if (!cut.isConnected) document.documentElement.append(cut);
    if (!cinemaRaf) cinemaRaf = requestAnimationFrame(cinemaFrame);
    // Theater size: use YouTube's own size button once, and undo it when cinema mode is turned off.
    const flexy = document.querySelector(S.watchFlexy);
    const button = document.querySelector(S.sizeButton);
    if (flexy && button && !flexy.hasAttribute('theater')) { button.click(); weMadeTheater = true; }
  }
  function stopCinema() {
    cancelAnimationFrame(cinemaRaf);
    cinemaRaf = 0;
    cut?.remove();
    const flexy = document.querySelector(S.watchFlexy);
    const button = document.querySelector(S.sizeButton);
    if (weMadeTheater && flexy?.hasAttribute('theater') && button) button.click();
    weMadeTheater = false;
  }

  // ---------------------------------------------------------------- frame screenshot (PNG of the current frame only)
  const pad = (n) => String(Math.floor(n)).padStart(2, '0');
  function frameReady(v, ms = 2000) {
    return new Promise((resolve) => {
      const events = ['loadeddata', 'seeked', 'canplay', 'timeupdate'];
      const done = () => { if (v.readyState >= 2 && v.videoWidth) finish(); };
      const timer = setTimeout(() => finish(), ms);
      function finish() { clearTimeout(timer); for (const ev of events) v.removeEventListener(ev, done); resolve(); }
      for (const ev of events) v.addEventListener(ev, done);
    });
  }
  async function screenshot() {
    const v = findVideo();
    if (v && (!v.videoWidth || v.readyState < 2)) await frameReady(v); // e.g. while the video is seeking or looping
    if (!v || !v.videoWidth || v.readyState < 2) return { error: 'No video frame is ready yet. Start the video and try again.' };
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    let blob = null;
    try {
      canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);
      blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('empty'))), 'image/png'));
    } catch {
      return { error: 'This video cannot be captured (it may be protected content).' };
    }
    const id = (new URLSearchParams(location.search).get('v') || 'video').replace(/[^\w-]/g, '').slice(0, 20) || 'video';
    const t = v.currentTime || 0;
    const name = `youtube-frame-${id}-${pad(t / 60)}m${pad(t % 60)}s.png`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.documentElement.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    showBadge('Frame saved');
    return { ok: true, name, width: canvas.width, height: canvas.height };
  }

  // ---------------------------------------------------------------- popup messages
  function status() {
    const v = findVideo();
    return { hasVideo: !!v, speed: v ? Math.round(v.playbackRate * 100) / 100 : desired, desired, loop: !!v?.loop };
  }
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'egyt-status') sendResponse(status());
    else if (msg?.type === 'egyt-speed') sendResponse(setSpeed(msg.speed));
    else if (msg?.type === 'egyt-screenshot') { screenshot().then(sendResponse); return true; }
    return false;
  });

  function applyAll(prev = {}) {
    applyClasses();
    applyToVideo();
    if (settings.cinema && !prev.cinema) startCinema();
    if (!settings.cinema && prev.cinema) stopCinema();
  }

  window.__egVideoTools = { status, setSpeed, screenshot };
  applyClasses();
  chrome.storage.local.get({ ...DEFAULTS, egAccount: null }).then(({ egAccount, ...data }) => {
    account = egAccount;
    saved = { ...DEFAULTS, ...data };
    settings = allowed() ? { ...saved } : { ...OFF };
    desired = settings.rememberSpeed ? clamp(settings.speed) : 1;
    const start = () => applyAll({});
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const prev = { ...settings };
    for (const [key, { newValue }] of Object.entries(changes)) if (key in DEFAULTS) saved[key] = newValue === undefined ? DEFAULTS[key] : newValue;
    const was = allowed();
    if (changes.egAccount) account = changes.egAccount.newValue || null;
    settings = allowed() ? { ...saved } : { ...OFF };
    if (was && !allowed()) {
      desired = 1;
      const v = findVideo();
      if (v) { setRate(v, 1); v.loop = false; }
    } else if (!was && allowed() && settings.rememberSpeed) desired = clamp(settings.speed);
    applyAll(prev);
  });
})();
