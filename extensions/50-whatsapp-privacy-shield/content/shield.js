/* Editgoo WhatsApp Privacy Shield – content script for web.whatsapp.com.
   Works only through local page styling: it puts category tokens on <html data-eg-wps="..."> and one <style> element
   blurs the matching elements (selectors in content/selectors.js). Reveal on hover is pure CSS; reveal on click marks
   the clicked element until the pointer leaves it.
   It never reads, stores or sends message text, names, photos or any other content of your chats, and it cannot
   change what WhatsApp's servers know (online status, last seen, read receipts). */
(() => {
  'use strict';
  if (window.__egPrivacyShield) return;

  const SEL = self.EG_WPS_SELECTORS || {};
  const CATS = ['messages', 'names', 'avatars', 'media', 'previews'];
  const DEFAULTS = { enabled: true, messages: true, names: true, avatars: true, media: true, previews: true, blur: 8, reveal: 'hover' };
  const ATTR = 'data-eg-wps';
  const REVEAL_ATTR = 'data-eg-wps-reveal';
  let saved = { ...DEFAULTS };
  let account = null; // the shield works while the user is signed in to Editgoo and has activated it (see ui/account.js)
  let settings = { ...DEFAULTS };
  const allowed = () => account?.authenticated === true && account.active === true && Date.now() - account.checked < 7 * 24 * 3600000;
  const effective = () => ({ ...saved, enabled: saved.enabled && allowed() });
  let styleEl = null;

  const list = (cat) => (SEL[cat] || []).join(', ');
  const blurPx = () => Math.min(30, Math.max(1, Number(settings.blur) || DEFAULTS.blur));

  function css() {
    const rules = [`:root{--eg-wps-blur:${blurPx()}px}`];
    for (const cat of CATS) {
      if (!SEL[cat]?.length) continue;
      // Only the outermost match of a category is blurred, so nested matches do not add up. :where() keeps this rule's
      // specificity low, so the reveal rules below (hover / click) always win.
      rules.push(`html[${ATTR}~="${cat}"] :where(${list(cat)}):not(:where(${list(cat)}) *){filter:blur(var(--eg-wps-blur))!important;transition:filter .12s ease!important}`);
    }
    const all = CATS.map(list).filter(Boolean).join(', ');
    rules.push(`html[${ATTR}~="hover"] :where(${all}):hover{filter:none!important}`);
    rules.push(`html[${ATTR}] [${REVEAL_ATTR}]{filter:none!important}`);
    return rules.join('\n');
  }

  function tokens() {
    const out = CATS.filter((c) => settings[c]);
    out.push(settings.reveal === 'click' ? 'click' : settings.reveal === 'never' ? 'never' : 'hover');
    return out.join(' ');
  }

  function apply() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'editgoo-privacy-shield';
    }
    styleEl.textContent = css();
    if (!styleEl.isConnected) (document.head || document.documentElement).append(styleEl);
    const root = document.documentElement;
    if (settings.enabled) root.setAttribute(ATTR, tokens());
    else root.removeAttribute(ATTR);
    if (!settings.enabled || settings.reveal !== 'click') clearReveals();
  }

  function clearReveals() {
    for (const el of document.querySelectorAll(`[${REVEAL_ATTR}]`)) el.removeAttribute(REVEAL_ATTR);
  }

  /** Selector of everything that is blurred right now (enabled categories). */
  function blurredSelector() {
    return CATS.filter((c) => settings[c] && SEL[c]?.length).map(list).join(', ');
  }

  // Reveal on click: the first click on a blurred item only reveals it (WhatsApp does not receive that click).
  window.addEventListener('click', (e) => {
    if (!settings.enabled || settings.reveal !== 'click') return;
    const sel = blurredSelector();
    if (!sel || !(e.target instanceof Element)) return;
    const hits = [];
    for (let el = e.target; el && el !== document.documentElement; el = el.parentElement) {
      if (el.matches(sel) && !el.hasAttribute(REVEAL_ATTR)) hits.push(el);
    }
    if (!hits.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    for (const el of hits) {
      el.setAttribute(REVEAL_ATTR, '');
      el.addEventListener('pointerleave', () => el.removeAttribute(REVEAL_ATTR), { once: true });
    }
  }, true);

  // Keep our attribute if the page rewrites <html> attributes.
  new MutationObserver(() => {
    const root = document.documentElement;
    if (settings.enabled && root.getAttribute(ATTR) !== tokens()) root.setAttribute(ATTR, tokens());
    if (styleEl && !styleEl.isConnected) (document.head || document.documentElement).append(styleEl);
  }).observe(document.documentElement, { attributes: true, attributeFilter: [ATTR] });

  window.__egPrivacyShield = { status: () => ({ enabled: settings.enabled, tokens: document.documentElement.getAttribute(ATTR) }) };

  apply(); // blur with the defaults right away (document_start), then use the saved settings
  chrome.storage.local.get({ ...DEFAULTS, egAccount: null }).then(({ egAccount, ...data }) => {
    account = egAccount;
    saved = { ...DEFAULTS, ...data };
    settings = effective();
    apply();
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let changed = false;
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (key in DEFAULTS) { saved[key] = newValue === undefined ? DEFAULTS[key] : newValue; changed = true; }
      if (key === 'egAccount') { account = newValue || null; changed = true; }
    }
    if (changed) { settings = effective(); apply(); }
  });
})();
