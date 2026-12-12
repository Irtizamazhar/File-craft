'use strict';
/* Broken Link Checker popup: collects the links of the current tab (activeTab) and opens the report tab. */
const $ = (sel) => document.querySelector(sel);
let currentTab = null;

/* Injected into the page (serialized, so it must be self-contained). Read-only. */
function collectForCheck(includeImages) {
  const clean = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const links = [];
  for (const a of document.querySelectorAll('a[href], area[href]')) {
    if (links.length >= 5000) break;
    const raw = (a.getAttribute('href') || '').trim();
    if (!raw) continue;
    let url;
    try { url = new URL(raw, document.baseURI).href; } catch (e) { continue; }
    const img = a.querySelector && a.querySelector('img[alt]');
    links.push({ url, raw: raw.slice(0, 2048), kind: 'link', text: clean(a.textContent) || clean(a.getAttribute('aria-label')) || clean(a.getAttribute('title')) || clean(img && img.getAttribute('alt')) });
  }
  if (includeImages) {
    for (const img of document.querySelectorAll('img')) {
      if (links.length >= 7000) break;
      const src = img.currentSrc || img.src;
      if (!src || /^(data|blob):/i.test(src)) continue;
      links.push({ url: src, raw: img.getAttribute('src') || '', kind: 'image', text: clean(img.getAttribute('alt')) });
    }
  }
  return { pageUrl: location.href, title: document.title, links };
}

function status(text, kind = '') {
  const box = $('#status');
  box.className = `eg-notice${kind ? ` eg-notice-${kind}` : ''}`;
  box.textContent = text;
  box.hidden = !text;
}

async function showAccess() {
  const all = await chrome.permissions.contains({ origins: ['<all_urls>'] });
  const text = $('#access-text');
  if (all) {
    text.replaceChildren(EG.el('span', { class: 'ok' }, 'Full checks are on for all sites.'), ' Exact status codes and redirects are shown for every link.');
  } else {
    text.textContent = 'Without access to the linked sites, Chrome only tells whether a link is reachable, not its status code. Allow checking to see 404s and redirects. The extension only requests the addresses on the page you check, without cookies.';
  }
  $('#allow-all').hidden = all;
  $('#revoke-all').hidden = !all;
}

async function init() {
  currentTab = await EG.activeTab();
  if (!currentTab || !EG.canScript(currentTab.url)) {
    $('#check').disabled = true;
    status('Chrome does not allow extensions on this page. Open a normal web page to check its links.', 'warn');
  } else {
    $('#page').hidden = false;
    $('#page-title').textContent = currentTab.title || EG.hostname(currentTab.url);
    $('#page-url').textContent = currentTab.url;
  }
  const { includeImages = false } = await chrome.storage.local.get('includeImages');
  $('#images').checked = includeImages;
  await showAccess();
}

$('#check').addEventListener('click', async () => {
  const btn = $('#check');
  btn.disabled = true;
  status('Collecting links…');
  try {
    const includeImages = $('#images').checked;
    const [res] = await chrome.scripting.executeScript({ target: { tabId: currentTab.id }, func: collectForCheck, args: [includeImages] });
    const data = res && res.result;
    if (!data) throw new Error('the page did not answer (it may still be loading)');
    if (!data.links.length) { status('This page has no links to check.', 'warn'); btn.disabled = false; return; }
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    // Session storage: the link list is kept only until the browser closes.
    await chrome.storage.session.set({ [`job:${id}`]: { id, pageUrl: data.pageUrl, title: data.title, created: Date.now(), includeImages, links: data.links } });
    await chrome.tabs.create({ url: chrome.runtime.getURL(`pages/report.html?job=${id}`), index: currentTab.index + 1, openerTabId: currentTab.id });
    window.close();
  } catch (err) {
    btn.disabled = false;
    const text = String(err && err.message || err);
    status(/^file:/i.test(currentTab.url) && /access|permission/i.test(text)
      ? 'To check local files, turn on "Allow access to file URLs" for this extension in chrome://extensions.'
      : `Could not read this page: ${text}`, 'error');
  }
});

$('#images').addEventListener('change', (e) => chrome.storage.local.set({ includeImages: e.target.checked }));
$('#allow-all').addEventListener('click', async () => {
  // The permission request must be the first await in the click handler (user gesture).
  const granted = await chrome.permissions.request({ origins: ['<all_urls>'] });
  EG.toast(granted ? 'Full checks are on' : 'Not allowed: statuses stay limited', granted ? 'ok' : 'info');
  showAccess();
});
$('#revoke-all').addEventListener('click', async () => {
  await chrome.permissions.remove({ origins: ['<all_urls>'] });
  showAccess();
});

init();
