/* Editgoo Link Preview – content script. Shows a small card when you rest the pointer on a link (default 600 ms, or
   only while Shift is held). The card lives in a shadow root (page styles cannot change it) and its data comes from
   the extension's service worker, which fetches the link without cookies. Skips javascript:, mailto:, tel:,
   same-page anchors and links to the page itself. Nothing is stored or sent anywhere else. */
(() => {
  'use strict';
  if (window.__egLinkPreview) return;

  const DEFAULTS = { enabled: true, delay: 600, shiftOnly: false, showImages: true, excluded: [] };
  let settings = { ...DEFAULTS };
  let host = null;
  let card = null;
  let shadow = null;
  let current = null; // link being previewed
  let hoverLink = null;
  let showTimer = 0;
  let hideTimer = 0;
  let token = 0;

  const pageHost = location.hostname;
  const isExcluded = (h) => (settings.excluded || []).some((d) => h === d || h.endsWith(`.${d}`));
  const active = () => settings.enabled && !isExcluded(pageHost);

  function linkFrom(target) {
    const a = target instanceof Element ? target.closest('a[href]') : null;
    if (!a || a.closest('editgoo-link-preview')) return null;
    let u;
    try { u = new URL(a.href, location.href); } catch { return null; }
    if (!/^https?:$/.test(u.protocol)) return null; // javascript:, mailto:, tel:, data:, ...
    const here = new URL(location.href);
    if (u.origin === here.origin && u.pathname === here.pathname && u.search === here.search) return null; // same page / anchors
    if (isExcluded(u.hostname)) return null;
    return a;
  }

  // ---------------------------------------------------------------- card UI
  const CSS = `
    :host{all:initial}
    .card{position:fixed;z-index:2147483647;width:340px;max-width:calc(100vw - 16px);background:#fff;color:#11182e;border:1px solid #e8dfe5;
      border-radius:14px;box-shadow:0 14px 36px rgba(17,24,46,.2);font:13px/1.45 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;
      overflow:hidden;animation:in .14s ease-out}
    @keyframes in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
    @media (prefers-reduced-motion:reduce){.card{animation:none}}
    .img{display:block;width:100%;max-height:170px;object-fit:cover;background:#faf7f8;border-bottom:1px solid #e8dfe5}
    .body{padding:11px 13px 12px;display:flex;flex-direction:column;gap:5px}
    .site{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#586074;font-weight:600;min-width:0}
    .site span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .title{font-size:14px;font-weight:750;letter-spacing:-.01em;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .desc{color:#3d4559;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
    .url{font:11.5px/1.4 ui-monospace,Consolas,monospace;color:#586074;word-break:break-all;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .redirect{font-size:11.5px;color:#9a5b00;font-weight:650}
    .badges{display:flex;gap:5px;flex-wrap:wrap}
    .badge{display:inline-flex;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:750;background:#f1eef0;color:#586074}
    .badge.bad{background:#fff0f2;color:#c8283c}
    .badge.ok{background:#e5f4ea;color:#16813b}
    .note{font-size:12px;color:#586074}
    .brand{font-size:10.5px;color:#9aa1b2;margin-top:2px}
    .loading{display:flex;align-items:center;gap:8px;color:#586074}
    .spin{width:14px;height:14px;border-radius:50%;border:2px solid #fde3e6;border-top-color:#f04457;animation:spin .8s linear infinite}
    @keyframes spin{to{transform:rotate(360deg)}}`;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function ensureCard() {
    if (host?.isConnected) return;
    host = document.createElement('editgoo-link-preview');
    shadow = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    shadow.adoptedStyleSheets = [sheet];
    card = el('div', 'card');
    card.setAttribute('role', 'tooltip');
    card.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    card.addEventListener('mouseleave', () => scheduleHide());
    shadow.append(card);
    document.documentElement.append(host);
  }

  function place(link) {
    const r = link.getBoundingClientRect();
    const w = Math.min(340, window.innerWidth - 16);
    const h = card.offsetHeight || 120;
    let left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    let top = r.bottom + 8;
    if (top + h > window.innerHeight - 8 && r.top - h - 8 > 8) top = r.top - h - 8;
    top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  }

  const prettyUrl = (u) => { try { const x = new URL(u); return (x.host + x.pathname + x.search).replace(/\/$/, ''); } catch { return u; } };
  const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
  const size = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : n ? `${n} B` : '');

  function render(link, data) {
    ensureCard();
    card.replaceChildren();
    const body = el('div', 'body');
    if (!data) {
      const row = el('div', 'loading');
      row.append(el('span', 'spin'), el('span', null, 'Loading preview…'));
      body.append(row, el('div', 'url', prettyUrl(link.href)));
      card.append(body);
      place(link);
      return;
    }
    if (data.imageData && settings.showImages) {
      const img = el('img', 'img');
      img.alt = '';
      img.src = data.imageData;
      img.addEventListener('error', () => img.remove());
      img.addEventListener('load', () => place(link));
      card.append(img);
    }
    const site = el('div', 'site');
    site.append(el('span', null, data.siteName || hostOf(data.finalUrl || data.url)));
    body.append(site);
    if (data.error === 'no-access') {
      body.append(el('div', 'title', 'Preview not available'));
      body.append(el('div', 'note', 'To preview links to other websites, turn on "All websites" in Editgoo Link Preview.'));
    } else if (data.error) {
      body.append(el('div', 'title', data.error === 'timeout' ? 'The site did not answer in time' : 'Could not load this link'));
    } else {
      const broken = data.status >= 400;
      const title = broken ? ([404, 410].includes(data.status) ? 'This link is broken' : 'The site returned an error') : data.title || data.pageTitle;
      if (title) body.append(el('div', 'title', title));
      if (data.description) body.append(el('div', 'desc', data.description));
    }
    const badges = el('div', 'badges');
    if (data.status) {
      const good = data.status >= 200 && data.status < 300;
      badges.append(el('span', `badge ${good ? 'ok' : 'bad'}`, good ? `${data.status} OK` : `${data.status} ${data.statusText || 'Error'}`));
    }
    const kinds = { pdf: 'PDF document', image: 'Image', video: 'Video file', audio: 'Audio file', file: 'File download', text: 'Text file' };
    if (kinds[data.kind]) badges.append(el('span', 'badge', [kinds[data.kind], size(data.size)].filter(Boolean).join(' · ')));
    if (badges.childNodes.length) body.append(badges);
    if (data.redirected) body.append(el('div', 'redirect', 'Redirects to'));
    body.append(el('div', 'url', prettyUrl(data.finalUrl || data.url)));
    body.append(el('div', 'brand', 'Editgoo Link Preview'));
    card.append(body);
    place(link);
  }

  async function show(link) {
    current = link;
    const my = ++token;
    render(link, null);
    let data = null;
    try { data = await chrome.runtime.sendMessage({ type: 'lp-preview', url: link.href, images: settings.showImages }); } catch { data = { url: link.href, error: 'network' }; }
    if (my !== token || current !== link || !host?.isConnected) return;
    render(link, data || { url: link.href, error: 'network' });
  }

  function hide() {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    token++;
    current = null;
    host?.remove();
  }
  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 250);
  }

  // ---------------------------------------------------------------- pointer handling
  document.addEventListener('mouseover', (e) => {
    if (!active()) return;
    const link = linkFrom(e.target);
    if (!link) return;
    if (link === current) { clearTimeout(hideTimer); return; }
    hoverLink = link;
    clearTimeout(showTimer);
    if (settings.shiftOnly && !e.shiftKey) return;
    showTimer = setTimeout(() => { if (hoverLink === link) show(link); }, Math.max(0, Number(settings.delay) || 0));
  }, true);
  document.addEventListener('mouseout', (e) => {
    const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (!link || link.contains(e.relatedTarget)) return;
    if (link === hoverLink) hoverLink = null;
    clearTimeout(showTimer);
    if (link === current && !(e.relatedTarget && host?.contains(e.relatedTarget))) scheduleHide();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current) hide();
    else if (e.key === 'Shift' && settings.shiftOnly && hoverLink && active() && hoverLink !== current) show(hoverLink);
  }, true);
  window.addEventListener('scroll', () => { if (current) hide(); }, { passive: true, capture: true });

  window.__egLinkPreview = { status: () => ({ active: active(), showing: !!current }) };

  chrome.storage.local.get(DEFAULTS).then((d) => { settings = { ...DEFAULTS, ...d }; }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const [k, { newValue }] of Object.entries(changes)) if (k in DEFAULTS) settings[k] = newValue === undefined ? DEFAULTS[k] : newValue;
    if (!active()) hide();
  });
})();
