/* Editgoo Show Password – content script.
   Injected into the current tab when you open the popup or press the shortcut (activeTab), or registered for the sites
   where you turned "always on" (optional host permission). Each frame handles its own document.

   Privacy rules this file follows:
   - It never reads, stores or sends the value of any field. It only switches the input's `type` attribute
     between "password" and "text" and marks fields it changed with data-eg-sp so they can be restored exactly.
   - Revealed fields are hidden again before a form is submitted (option, on by default) and always when the page is
     left, so Chrome never sees a password field as a normal text field at submit time. */
(() => {
  'use strict';
  if (window.__egShowPassword) { window.__egShowPassword.refresh(); return; }

  const ATTR = 'data-eg-sp';
  const DEFAULTS = { eyeButtons: true, hideOnSubmit: true, hideOnBlur: false, hideAfter: 0 };
  let settings = { ...DEFAULTS };
  const timers = new WeakMap();
  const blurWatched = new WeakSet();

  // ------------------------------------------------------------------ finding fields
  const isTarget = (el) => el instanceof HTMLInputElement && (el.type === 'password' || el.hasAttribute(ATTR));

  /** Password inputs in this document, including inside open shadow roots. */
  function allFields() {
    const found = [];
    const visit = (root) => {
      for (const el of root.querySelectorAll('input')) if (isTarget(el)) found.push(el);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.shadowRoot && node !== overlay.host) visit(node.shadowRoot);
      }
    };
    visit(document);
    return found;
  }

  const isShown = (input) => input.hasAttribute(ATTR) && input.type !== 'password';

  // ------------------------------------------------------------------ show / hide
  function reveal(input) {
    if (input.type !== 'password') return false;
    input.setAttribute(ATTR, 'shown');
    input.type = 'text';
    armAutoHide(input);
    return true;
  }

  function conceal(input) {
    clearTimeout(timers.get(input));
    timers.delete(input);
    if (!input.hasAttribute(ATTR)) return false;
    // Only put back what we changed: the type and our marker attribute.
    if (input.type !== 'password') input.type = 'password';
    input.removeAttribute(ATTR);
    return true;
  }

  function armAutoHide(input) {
    clearTimeout(timers.get(input));
    const seconds = Number(settings.hideAfter) || 0;
    if (seconds > 0) timers.set(input, setTimeout(() => { conceal(input); overlay.update(); }, seconds * 1000));
    if (!blurWatched.has(input)) {
      blurWatched.add(input);
      input.addEventListener('blur', () => {
        if (settings.hideOnBlur && isShown(input)) { conceal(input); overlay.update(); }
      });
    }
  }

  function status() {
    const fields = allFields();
    return { total: fields.length, shown: fields.filter(isShown).length };
  }

  function showAll() {
    for (const input of allFields()) reveal(input);
    overlay.update();
    return status();
  }

  function hideAll() {
    for (const input of allFields()) conceal(input);
    overlay.update();
    return status();
  }

  // ------------------------------------------------------------------ eye buttons (one overlay, closed shadow DOM)
  // The buttons live in a single fixed-position layer instead of next to each input, so the page layout and CSS
  // selectors such as `input + label` keep working.
  const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';
  const STYLE = `
    :host{all:initial}
    .eg-sp-btn{position:fixed;z-index:2147483646;width:24px;height:24px;margin:0;padding:3px;border:0;border-radius:6px;
      background:rgba(255,255,255,.92);color:#586074;cursor:pointer;display:grid;place-items:center;box-sizing:border-box;
      box-shadow:0 1px 3px rgba(17,24,46,.18);transition:color .12s,background .12s}
    .eg-sp-btn:hover{color:#d52e43;background:#fff}
    .eg-sp-btn[data-shown="1"]{color:#f04457}
    .eg-sp-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .eg-sp-btn[hidden]{display:none}`;

  const overlay = {
    host: null,
    root: null,
    buttons: new Map(), // input -> button
    frame: 0,
    interval: 0,

    ensure() {
      if (this.host && this.host.isConnected) return;
      if (!this.host) {
        this.host = document.createElement('div');
        this.host.setAttribute('data-editgoo', 'show-password');
        const s = this.host.style;
        for (const [k, v] of Object.entries({ all: 'initial', position: 'fixed', top: '0', left: '0', width: '0', height: '0', 'z-index': '2147483646' })) s.setProperty(k, v, 'important');
        this.root = this.host.attachShadow({ mode: 'closed' });
        const style = document.createElement('style');
        style.textContent = STYLE;
        this.root.append(style);
      }
      document.documentElement.append(this.host);
    },

    makeButton(input) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eg-sp-btn';
      btn.tabIndex = -1; // keep the page's own tab order; keyboard users have the shortcut
      // Keep focus (and the caret) in the password field when the button is pressed.
      btn.addEventListener('pointerdown', (e) => e.preventDefault());
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isShown(input)) conceal(input); else reveal(input);
        this.update();
      });
      this.root.append(btn);
      return btn;
    },

    /** Add, move or remove buttons to match the password fields that are on screen now. */
    update() {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      if (!settings.eyeButtons) { this.clear(); return; }
      const fields = allFields();
      if (!fields.length && !this.buttons.size) return;
      this.ensure();
      const live = new Set(fields);
      for (const [input, btn] of this.buttons) {
        if (!live.has(input) || !input.isConnected) { btn.remove(); this.buttons.delete(input); }
      }
      const vw = window.innerWidth, vh = window.innerHeight;
      for (const input of fields) {
        let btn = this.buttons.get(input);
        if (!btn) { btn = this.makeButton(input); this.buttons.set(input, btn); }
        const r = input.getBoundingClientRect();
        const visible = r.width >= 40 && r.height >= 14 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw
          && getComputedStyle(input).visibility !== 'hidden';
        btn.hidden = !visible;
        if (!visible) continue;
        const size = 24;
        btn.style.left = `${Math.round(r.right - size - 6)}px`;
        btn.style.top = `${Math.round(r.top + (r.height - size) / 2)}px`;
        const shown = isShown(input);
        btn.dataset.shown = shown ? '1' : '0';
        const label = shown ? 'Hide password' : 'Show password';
        if (btn.getAttribute('aria-label') !== label) {
          btn.setAttribute('aria-label', label);
          btn.title = `${label} (Editgoo)`;
          btn.innerHTML = shown ? EYE_OFF : EYE;
        }
      }
      // Fields move without events (animations, late layout): re-check once a second while buttons exist.
      if (this.buttons.size && !this.interval) this.interval = setInterval(() => this.schedule(), 1000);
      if (!this.buttons.size && this.interval) { clearInterval(this.interval); this.interval = 0; }
    },

    schedule() {
      if (!this.frame) this.frame = requestAnimationFrame(() => this.update());
    },

    clear() {
      for (const btn of this.buttons.values()) btn.remove();
      this.buttons.clear();
      if (this.interval) { clearInterval(this.interval); this.interval = 0; }
      this.host?.remove();
    },
  };

  // ------------------------------------------------------------------ page events
  window.addEventListener('scroll', () => overlay.schedule(), { capture: true, passive: true });
  window.addEventListener('resize', () => overlay.schedule(), { passive: true });

  // Hide before the browser processes a form submission (so autofill never stores a password as plain text).
  document.addEventListener('submit', (event) => {
    if (!settings.hideOnSubmit) return;
    const form = event.target;
    const inForm = allFields().filter((f) => f.form === form || (form instanceof Node && form.contains(f)));
    for (const input of inForm.length ? inForm : allFields()) conceal(input);
    overlay.update();
  }, true);
  // Always restore the original state when the page is left or put into the back/forward cache.
  window.addEventListener('pagehide', () => { for (const input of allFields()) conceal(input); });

  // New password fields (single-page apps, login dialogs): rescan only when inputs are added or a type changes.
  let rescanTimer = 0;
  const observer = new MutationObserver((records) => {
    for (const rec of records) {
      if (rec.type === 'attributes' || [...rec.addedNodes].some((n) => n.nodeType === 1 && (n.nodeName === 'INPUT' || n.shadowRoot || n.querySelector?.('input')))
        || [...rec.removedNodes].some((n) => n.nodeType === 1)) {
        clearTimeout(rescanTimer);
        rescanTimer = setTimeout(() => overlay.update(), 250);
        return;
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['type'] });

  // ------------------------------------------------------------------ settings
  function applySettings(next) {
    settings = { ...DEFAULTS, ...(next || {}) };
    overlay.update();
  }
  try {
    chrome.storage.local.get('settings').then((data) => applySettings(data.settings)).catch(() => applySettings());
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.settings) applySettings(changes.settings.newValue);
    });
  } catch {
    applySettings(); // extension context gone (updated or removed): keep working with defaults
  }

  window.__egShowPassword = { status, showAll, hideAll, refresh: () => { overlay.update(); return status(); } };
})();
