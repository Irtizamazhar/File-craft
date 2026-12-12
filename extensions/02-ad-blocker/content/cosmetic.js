/* Editgoo Ad Blocker – hides empty ad boxes left behind by blocked ads (only on sites where you allowed it). */
(() => {
  'use strict';
  if (window.__egAdBoxes) return;
  window.__egAdBoxes = true;
  const SELECTORS = [
    'ins.adsbygoogle', '[id^="div-gpt-ad"]', '[id^="google_ads_iframe"]', 'iframe[id^="google_ads_"]', '[data-google-query-id]',
    'iframe[src*="doubleclick.net"]', 'iframe[src*="googlesyndication.com"]', 'iframe[src*="amazon-adsystem.com"]',
    'amp-ad', '.trc_related_container', '.OUTBRAIN', '[id^="taboola-"]',
  ];
  chrome.storage.local.get(['paused', 'allowSites']).then(({ paused = false, allowSites = [] }) => {
    let host = location.hostname.replace(/^www\./, '');
    try { if (window.top !== window) host = new URL(document.referrer || location.href).hostname.replace(/^www\./, ''); } catch { /* keep */ }
    if (paused || allowSites.some((s) => host === s || host.endsWith(`.${s}`))) return;
    const style = document.createElement('style');
    style.setAttribute('data-editgoo', 'ad-boxes');
    style.textContent = `${SELECTORS.join(',')}{display:none!important}`;
    (document.head || document.documentElement).append(style);
  }).catch(() => {});
})();
