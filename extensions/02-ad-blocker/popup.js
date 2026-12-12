/* Editgoo Ad Blocker – popup: this site's count and on/off, global pause, optional ad-box hiding. */
'use strict';
const $ = (id) => document.getElementById(id);
let tab = null;
let host = '';
let allowSites = [];
let paused = false;
let allGranted = false;
let ruleDomains = new Map();

const siteOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const covers = (site, entry) => site === entry || site.endsWith(`.${entry}`);
const isAllowed = (site) => allowSites.some((s) => covers(site, s));

async function loadRuleNames() {
  try {
    const rules = await (await fetch(chrome.runtime.getURL('rules/ads.json'))).json();
    ruleDomains = new Map(rules.map((r) => [r.id, r.condition.urlFilter.replace(/^\|\|/, '').replace(/\^$/, '')]));
    $('list-size').textContent = `${rules.length} rules in the Editgoo list`;
  } catch { /* the count still works without names */ }
}

function renderSite() {
  const status = $('site-status');
  const box = $('site-on');
  if (!host) {
    $('host').textContent = 'Not a web page';
    status.textContent = 'Blocking only works on websites.';
    status.className = 'eg-small eg-muted';
    box.disabled = true;
    box.checked = false;
    return;
  }
  $('host').textContent = host;
  $('host').title = host;
  box.disabled = paused;
  box.checked = !paused && !isAllowed(host);
  if (paused) { status.textContent = 'Paused everywhere'; status.className = 'eg-small is-off'; }
  else if (isAllowed(host)) { status.textContent = 'Allowed: ads are not blocked here'; status.className = 'eg-small is-off'; }
  else { status.textContent = 'Blocking is on for this site'; status.className = 'eg-small is-on'; }
}

async function refreshCount() {
  if (!tab || !tab.id || !host) { $('count').textContent = '–'; return; }
  try {
    const { rulesMatchedInfo } = await chrome.declarativeNetRequest.getMatchedRules({ tabId: tab.id });
    const mine = rulesMatchedInfo.filter((info) => info.rule.rulesetId === 'ads');
    $('count').textContent = String(mine.length);
    const counts = new Map();
    for (const info of mine) {
      const name = ruleDomains.get(info.rule.ruleId) || `rule ${info.rule.ruleId}`;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    $('blocked-list').replaceChildren(...top.map(([name, n]) => EG.el('div', { class: 'ab-blocked-row' }, EG.el('span', { title: name }, name), EG.el('span', {}, `${n}×`))));
    $('blocked-list').hidden = !top.length;
  } catch {
    $('count').textContent = '–'; // Chrome limits how often counts can be read
  }
}

$('site-on').addEventListener('change', async (e) => {
  if (e.target.checked) allowSites = allowSites.filter((s) => !covers(host, s));
  else if (!isAllowed(host)) allowSites = [...allowSites, host].sort();
  await chrome.storage.local.set({ allowSites });
  renderSite();
  $('reload-row').hidden = false;
  EG.toast(e.target.checked ? `Blocking on ${host}` : `Ads allowed on ${host}`, e.target.checked ? 'ok' : 'info');
});
$('reload').addEventListener('click', () => { chrome.tabs.reload(tab.id); window.close(); });

$('paused').addEventListener('change', async (e) => {
  paused = e.target.checked;
  await chrome.storage.local.set({ paused });
  renderSite();
  $('reload-row').hidden = !host;
  EG.toast(paused ? 'Blocking paused everywhere' : 'Blocking is back on', paused ? 'info' : 'ok');
});

$('cosmetic').addEventListener('change', async (e) => {
  if (e.target.checked) {
    const granted = await SiteAccess.requestAll(); // first await: needs the click
    e.target.checked = granted;
    if (granted) EG.toast('Empty ad boxes will be hidden', 'ok');
  } else {
    await SiteAccess.revokeAll();
    EG.toast('Ad boxes are no longer hidden');
  }
  allGranted = await SiteAccess.hasAll();
});

for (const id of ['about', 'about-link']) {
  $(id).addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });
}

(async () => {
  const data = await chrome.storage.local.get(['allowSites', 'paused']);
  allowSites = data.allowSites || [];
  paused = !!data.paused;
  $('paused').checked = paused;
  allGranted = await SiteAccess.hasAll();
  $('cosmetic').checked = allGranted;
  tab = await EG.activeTab();
  host = tab && /^https?:/i.test(tab.url || '') ? siteOf(tab.url) : '';
  renderSite();
  await loadRuleNames();
  await refreshCount();
})();
