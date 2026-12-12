/* Editgoo Cookie Manager – small helpers shared by the popup and the service worker (window.CM / self.CM). */
(() => {
  'use strict';
  // Second-level suffixes where the site name is one label further left (e.g. example.co.uk). Not a full public
  // suffix list: unknown cases fall back to the last two labels, which only makes the permission request broader.
  const TWO_LEVEL = new Set(('co.uk org.uk ac.uk gov.uk me.uk ltd.uk plc.uk net.uk com.au net.au org.au edu.au gov.au co.nz org.nz '
    + 'co.jp ne.jp or.jp ac.jp go.jp com.br net.br org.br gov.br com.mx com.ar com.tr co.in net.in org.in gov.in co.za org.za com.cn '
    + 'net.cn org.cn com.hk com.sg com.tw com.pk net.pk org.pk edu.pk gov.pk co.kr or.kr co.id or.id com.my com.ph com.vn co.th '
    + 'com.sa com.eg com.ng co.il com.ua com.bd com.co com.pe com.ve com.ec').split(' '));
  const PRIVATE = ['github.io', 'blogspot.com', 'herokuapp.com', 'netlify.app', 'vercel.app', 'pages.dev', 'web.app', 'firebaseapp.com', 'azurewebsites.net', 'appspot.com'];

  const hostOf = (url) => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } };
  const isIp = (host) => /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':') || host.startsWith('[');

  /** example.com for www.shop.example.com (best effort, see TWO_LEVEL). */
  function siteOf(hostOrUrl) {
    const host = (hostOrUrl.includes('/') ? hostOf(hostOrUrl) : String(hostOrUrl).toLowerCase()).replace(/\.$/, '');
    if (!host || isIp(host) || !host.includes('.')) return host;
    const priv = PRIVATE.find((p) => host === p || host.endsWith(`.${p}`));
    const labels = host.split('.');
    if (priv) return labels.slice(-(priv.split('.').length + 1)).join('.');
    const lastTwo = labels.slice(-2).join('.');
    return labels.slice(TWO_LEVEL.has(lastTwo) ? -3 : -2).join('.');
  }

  /** Host permission pattern that covers the site and all its subdomains (needed to read cookies set on .example.com). */
  function sitePattern(hostOrUrl) {
    const site = siteOf(hostOrUrl);
    if (!site) return null;
    return isIp(site) || !site.includes('.') ? `*://${site}/*` : `*://*.${site}/*`;
  }

  const covers = (host, site) => host === site || host.endsWith(`.${site}`);

  /** Normalise user input ("https://www.Example.com/x") to a site ("example.com"). */
  function normalizeSite(input) {
    let t = String(input || '').trim().toLowerCase();
    if (!t) return '';
    if (!/^[a-z][a-z0-9+.-]*:\/\//.test(t)) t = `http://${t}`;
    const host = hostOf(t).replace(/^www\./, '');
    return /^[a-z0-9.-]+$/.test(host) ? host : '';
  }

  /** URL that chrome.cookies.remove needs for a cookie. */
  const cookieUrl = (c) => `http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path || '/'}`;

  /** Origins to keep when cleaning (browsingData keeps cookies for the whole registrable domain of each origin). */
  const keepOrigins = (sites) => sites.flatMap((s) => [`https://${s}`, `http://${s}`]);

  (typeof self !== 'undefined' ? self : window).CM = { hostOf, siteOf, sitePattern, covers, normalizeSite, cookieUrl, keepOrigins, isIp };
})();
