/* Editgoo Cookie Manager – popup. Cookie values are only shown on screen when you click the eye; never stored. */
'use strict';
const $ = (id) => document.getElementById(id);
let tab = null;
let host = '';
let site = '';
let state = { blocking: true, allowTrackers: [], keepCookies: [], autoClean: false };
let cookies = [];
const revealed = new Set();

const ICON = {
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
};
function iconBtn(kind, label, onClick) {
  const btn = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: label, 'aria-label': label, dataset: { action: kind } });
  btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[kind]}</svg>`;
  btn.addEventListener('click', onClick);
  return btn;
}
/** Destructive buttons need a second click within 5 s. */
function twoStep(btn, run) {
  const original = btn.textContent;
  let timer = 0;
  const reset = () => { clearTimeout(timer); btn.dataset.armed = '0'; btn.textContent = original; };
  btn.addEventListener('click', async () => {
    if (btn.dataset.armed !== '1') { btn.dataset.armed = '1'; btn.textContent = 'Click again to confirm'; timer = setTimeout(reset, 5000); return; }
    reset();
    await run();
  });
}
const save = (patch) => { Object.assign(state, patch); return chrome.storage.local.set(patch); };

// ------------------------------------------------------------------ cookies
const pattern = () => CM.sitePattern(host);
const hasCookieAccess = () => chrome.permissions.contains({ permissions: ['cookies'], origins: [pattern()] });

async function showCookies() {
  if (!host) { $('cookie-na').hidden = false; return; }
  $('keep-row').hidden = false;
  if (!(await hasCookieAccess())) {
    $('access-site').textContent = site;
    $('cookie-access').hidden = false;
    $('cookie-ui').hidden = true;
    return;
  }
  $('cookie-access').hidden = true;
  $('cookie-ui').hidden = false;
  const [forPage, forSite] = await Promise.all([chrome.cookies.getAll({ url: tab.url }), chrome.cookies.getAll({ domain: site })]);
  const seen = new Map();
  for (const c of [...forPage, ...forSite]) seen.set(`${c.name}|${c.domain}|${c.path}|${c.storeId}`, c);
  cookies = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  renderCookies();
}

function renderCookies() {
  const q = $('filter').value.trim().toLowerCase();
  const shown = cookies.filter((c) => !q || c.name.toLowerCase().includes(q));
  $('cookies').replaceChildren(...shown.map((c) => {
    const key = `${c.name}|${c.domain}|${c.path}`;
    const flags = EG.el('span', { class: 'cm-flags' },
      c.session ? EG.el('span', { class: 'eg-badge eg-badge-muted' }, 'Session') : null,
      c.secure ? EG.el('span', { class: 'eg-badge eg-badge-ok' }, 'Secure') : null,
      c.httpOnly ? EG.el('span', { class: 'eg-badge eg-badge-ok' }, 'HttpOnly') : null,
      c.sameSite && c.sameSite !== 'unspecified' ? EG.el('span', { class: 'eg-badge eg-badge-muted' }, `SameSite ${c.sameSite.replace('_restriction', '')}`) : null,
      c.domain !== host && c.domain.replace(/^\./, '') !== host ? EG.el('span', { class: 'eg-badge eg-badge-warn' }, 'Site-wide') : null);
    const expires = c.session ? 'ends with the browser session' : `expires ${EG.fmtDate(c.expirationDate * 1000)}`;
    const value = revealed.has(key) ? EG.el('span', { class: 'cm-value' }, c.value || '(empty)') : EG.el('span', { class: 'cm-meta' }, 'Value hidden');
    return EG.el('div', { class: 'eg-list-item cm-cookie', dataset: { name: c.name } },
      EG.el('div', { class: 'cm-cookie-body' },
        EG.el('span', { class: 'cm-name eg-truncate', title: c.name }, c.name),
        EG.el('span', { class: 'cm-meta eg-truncate', title: `${c.domain}${c.path}` }, `${c.domain}${c.path} · ${expires}`),
        flags, value),
      EG.el('div', { class: 'cm-actions' },
        iconBtn('eye', revealed.has(key) ? 'Hide value' : 'Show value', () => { if (revealed.has(key)) revealed.delete(key); else revealed.add(key); renderCookies(); }),
        iconBtn('trash', `Delete ${c.name}`, async () => {
          await chrome.cookies.remove({ url: CM.cookieUrl(c), name: c.name, storeId: c.storeId });
          EG.toast(`Deleted ${c.name}`, 'ok');
          showCookies();
        })));
  }));
  $('cookies').hidden = !shown.length;
  $('cookies-empty').hidden = !!shown.length;
  $('cookies-empty').textContent = cookies.length ? 'No cookies match the filter.' : 'No cookies for this site.';
  $('cookie-summary').textContent = `${cookies.length} cookie${cookies.length === 1 ? '' : 's'} for ${site}`;
  $('delete-all').disabled = !cookies.length;
}

$('view-cookies').addEventListener('click', async () => {
  const ok = await chrome.permissions.request({ permissions: ['cookies'], origins: [pattern()] }); // first await
  if (ok) showCookies();
});
$('filter').addEventListener('input', renderCookies);
twoStep($('delete-all'), async () => {
  for (const c of cookies) await chrome.cookies.remove({ url: CM.cookieUrl(c), name: c.name, storeId: c.storeId });
  EG.toast(`Deleted ${cookies.length} cookies`, 'ok');
  showCookies();
});
$('keep-site').addEventListener('change', async (e) => {
  const keep = state.keepCookies.filter((s) => s !== site);
  await save({ keepCookies: e.target.checked ? [...keep, site].sort() : keep });
  renderLists();
});

// ------------------------------------------------------------------ trackers
async function showTrackers() {
  $('blocking').checked = state.blocking;
  $('site-trackers').checked = state.blocking && !state.allowTrackers.some((s) => CM.covers(host, s));
  $('site-trackers').disabled = !state.blocking || !host;
  if (!host || !tab) return;
  try {
    const rules = await (await fetch(chrome.runtime.getURL('rules/trackers.json'))).json();
    $('list-size').textContent = `Editgoo tracker list: ${rules.length} rules for known third-party trackers.`;
    const names = new Map(rules.map((r) => [r.id, r.condition.urlFilter.replace(/^\|\||\^$/g, '')]));
    const { rulesMatchedInfo } = await chrome.declarativeNetRequest.getMatchedRules({ tabId: tab.id });
    const mine = rulesMatchedInfo.filter((i) => i.rule.rulesetId === 'trackers');
    $('tracker-count').textContent = String(mine.length);
    const counts = new Map();
    for (const i of mine) { const n = names.get(i.rule.ruleId) || `rule ${i.rule.ruleId}`; counts.set(n, (counts.get(n) || 0) + 1); }
    $('tracker-list').replaceChildren(...[...counts].sort((a, b) => b[1] - a[1]).map(([n, k]) => EG.el('div', { class: 'eg-list-item' }, EG.el('span', { class: 'eg-grow eg-truncate eg-mono' }, n), EG.el('span', { class: 'eg-muted eg-small' }, `${k}×`))));
    $('tracker-list').hidden = !counts.size;
  } catch { /* Chrome limits how often counts can be read */ }
}
$('blocking').addEventListener('change', async (e) => { await save({ blocking: e.target.checked }); showTrackers(); $('reload-hint').hidden = false; });
$('site-trackers').addEventListener('change', async (e) => {
  const rest = state.allowTrackers.filter((s) => !CM.covers(host, s));
  await save({ allowTrackers: e.target.checked ? rest : [...rest, host.replace(/^www\./, '')].sort() });
  $('reload-hint').hidden = false;
  renderLists();
});

// ------------------------------------------------------------------ auto-clean (consent first)
$('auto').addEventListener('change', async (e) => {
  if (e.target.checked) { e.target.checked = false; $('consent').hidden = false; return; }
  await save({ autoClean: false });
  EG.toast('Auto-clean is off');
});
$('consent-no').addEventListener('click', () => { $('consent').hidden = true; });
$('consent-yes').addEventListener('click', async () => {
  const ok = await chrome.permissions.request({ permissions: ['browsingData'] }); // first await
  if (!ok) return;
  await save({ autoClean: true, autoCleanConsentAt: Date.now() });
  $('auto').checked = true;
  $('consent').hidden = true;
  EG.toast('Cookies will be deleted when Chrome starts', 'ok', 2600);
});
twoStep($('clean-now'), async () => {
  const ok = await chrome.permissions.request({ permissions: ['browsingData'] });
  if (!ok) return;
  const options = { since: 0 };
  if (state.keepCookies.length) options.excludeOrigins = CM.keepOrigins(state.keepCookies);
  await chrome.browsingData.remove(options, { cookies: true });
  await chrome.storage.local.set({ lastClean: { at: Date.now(), kept: state.keepCookies.length, manual: true } });
  EG.toast('Cookies deleted', 'ok');
  showLastClean();
  showCookies();
});
async function showLastClean() {
  const { lastClean } = await chrome.storage.local.get('lastClean');
  $('last-clean').textContent = lastClean ? `Last clean: ${EG.fmtDate(lastClean.at)}${lastClean.manual ? ' (manual)' : ''}.` : '';
}

function siteList(listId, emptyId, sites, onRemove) {
  $(listId).replaceChildren(...sites.map((s) => EG.el('div', { class: 'eg-list-item cm-row-site' }, EG.el('span', { class: 'eg-truncate' }, s), iconBtn('x', `Remove ${s}`, () => onRemove(s)))));
  $(listId).hidden = !sites.length;
  $(emptyId).hidden = !!sites.length;
}
function renderLists() {
  siteList('keep-list', 'keep-empty', state.keepCookies, async (s) => { await save({ keepCookies: state.keepCookies.filter((x) => x !== s) }); renderLists(); });
  siteList('allow-list', 'allow-empty', state.allowTrackers, async (s) => { await save({ allowTrackers: state.allowTrackers.filter((x) => x !== s) }); renderLists(); showTrackers(); });
  $('keep-site').checked = !!site && state.keepCookies.includes(site);
}
$('keep-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const s = CM.normalizeSite($('keep-input').value);
  if (!s) { EG.toast('Enter a site like example.com', 'error'); return; }
  const kept = CM.siteOf(s);
  if (!state.keepCookies.includes(kept)) await save({ keepCookies: [...state.keepCookies, kept].sort() });
  $('keep-input').value = '';
  renderLists();
});

(async () => {
  const data = await chrome.storage.local.get(['blocking', 'allowTrackers', 'keepCookies', 'autoClean']);
  state = { blocking: data.blocking !== false, allowTrackers: data.allowTrackers || [], keepCookies: data.keepCookies || [], autoClean: !!data.autoClean };
  tab = await EG.activeTab();
  host = tab && /^https?:/i.test(tab.url || '') ? CM.hostOf(tab.url) : '';
  site = host ? CM.siteOf(host) : '';
  $('host').textContent = host ? host.replace(/^www\./, '') : 'Not a web page';
  $('site-sub').textContent = host ? `Cookies and trackers for ${site}` : 'Open a website to see its cookies.';
  $('auto').checked = state.autoClean;
  EG.tabs(document.querySelector('.eg-tabs'));
  renderLists();
  showLastClean();
  await Promise.all([showCookies(), showTrackers()]);
})();
