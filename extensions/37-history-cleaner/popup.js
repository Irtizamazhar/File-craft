/* Editgoo History Cleaner – popup. */
'use strict';
const $ = (id) => document.getElementById(id);
let settings = { ...HC.DEFAULTS };
let tab = null;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const saveSettings = () => chrome.storage.local.set({ settings });

/** Destructive buttons need two clicks: the first one arms the button for 5 seconds. */
function twoStep(btn, run, armedText = 'Confirm') {
  const original = btn.textContent;
  let timer = 0;
  const reset = () => { clearTimeout(timer); btn.dataset.armed = '0'; btn.textContent = original; };
  btn.addEventListener('click', async () => {
    if (btn.dataset.armed !== '1') {
      btn.dataset.armed = '1';
      btn.textContent = armedText;
      timer = setTimeout(reset, 5000);
      return;
    }
    reset();
    btn.disabled = true;
    try { await run(); } catch (err) { EG.toast(err && err.message ? err.message : 'Could not delete.', 'error', 3000); }
    btn.disabled = false;
  });
}

// ------------------------------------------------------------------ access
async function hasAccess() { return chrome.permissions.contains({ permissions: ['history'] }); }

async function showState() {
  const ok = await hasAccess();
  $('access').hidden = ok;
  $('app').hidden = !ok;
  if (ok) await refreshAll();
}

$('grant').addEventListener('click', async () => {
  const granted = await chrome.permissions.request({ permissions: ['history'] }); // first await: needs the click
  if (granted) { EG.toast('Access allowed', 'ok'); showState(); }
});
$('revoke').addEventListener('click', async () => {
  await chrome.permissions.remove({ permissions: ['history'] });
  EG.toast('History access removed');
  showState();
});

// ------------------------------------------------------------------ clean: this site
const currentSite = () => (tab && /^https?:/i.test(tab.url) ? HC.normalizeSite(tab.url) : '');

async function refreshSiteCard() {
  const site = currentSite();
  $('site-card').hidden = !site;
  if (!site) return;
  $('site-host').textContent = site;
  const items = await HC.findBySite(site);
  $('site-count').textContent = items.length ? `${plural(items.length, 'page')} in your history` : 'Nothing in your history';
  $('delete-site').disabled = !items.length;
}
twoStep($('delete-site'), async () => {
  const removed = await HC.deleteBySite(currentSite());
  EG.toast(`Deleted ${plural(removed, 'page')} from ${currentSite()}`, 'ok');
  refreshAll();
});

// ------------------------------------------------------------------ clean: by time
function rangeTimes() {
  const value = $('range').value;
  if (value !== 'custom') return HC.RANGES[value]();
  const from = $('from').value ? new Date($('from').value).getTime() : NaN;
  const to = $('to').value ? new Date($('to').value).getTime() : Date.now();
  return [from, to];
}

async function refreshRangePreview() {
  $('custom').hidden = $('range').value !== 'custom';
  const [start, end] = rangeTimes();
  const out = $('range-preview');
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
    out.textContent = 'Choose a start time before the end time.';
    $('delete-range').disabled = true;
    return;
  }
  const { remove, kept } = await HC.previewRange(start, end, settings.whitelist);
  out.textContent = remove ? `${plural(remove, 'page')} will be deleted${kept ? `, ${kept} kept` : ''}.` : `Nothing to delete${kept ? ` (${kept} kept)` : ''}.`;
  $('delete-range').disabled = !remove;
}
$('range').addEventListener('change', refreshRangePreview);
$('from').addEventListener('change', refreshRangePreview);
$('to').addEventListener('change', refreshRangePreview);
twoStep($('delete-range'), async () => {
  const [start, end] = rangeTimes();
  const { removed, kept } = await HC.deleteRange(start, end, settings.whitelist);
  EG.toast(`Deleted ${plural(removed, 'page')}${kept ? `, kept ${kept}` : ''}`, 'ok');
  refreshAll();
});

// ------------------------------------------------------------------ clean: by site
async function refreshSitePreview() {
  const site = HC.normalizeSite($('site-input').value);
  if (!$('site-input').value.trim()) { $('site-preview').textContent = 'Subdomains are included.'; $('delete-by-site').disabled = true; return; }
  if (!site) { $('site-preview').textContent = 'Enter a site like example.com.'; $('delete-by-site').disabled = true; return; }
  const items = await HC.findBySite(site);
  $('site-preview').textContent = items.length ? `${plural(items.length, 'page')} from ${site} (subdomains included).` : `Nothing from ${site} in your history.`;
  $('delete-by-site').disabled = !items.length;
}
$('site-input').addEventListener('input', EG.debounce(refreshSitePreview, 250));
twoStep($('delete-by-site'), async () => {
  const site = HC.normalizeSite($('site-input').value);
  const removed = await HC.deleteBySite(site);
  EG.toast(`Deleted ${plural(removed, 'page')} from ${site}`, 'ok');
  refreshAll();
});

function refreshKeepNote() {
  const note = $('keep-note');
  note.hidden = !settings.whitelist.length;
  note.textContent = `Kept sites (${settings.whitelist.join(', ')}) are skipped by time-range cleaning. Other pages in the period are removed with all their visits, because Chrome can only delete visits by time for all sites at once.`;
}

// ------------------------------------------------------------------ search
async function runSearch() {
  const text = $('query').value.trim();
  const items = text ? await HC.search(text, 200) : [];
  const list = $('results');
  list.replaceChildren(...items.map((item) => {
    const box = EG.el('input', { type: 'checkbox', value: item.url, 'aria-label': `Select ${item.title || item.url}` });
    box.addEventListener('change', updateSelection);
    return EG.el('label', { class: 'eg-list-item hc-result' }, box,
      EG.el('span', { class: 'hc-result-body' },
        EG.el('span', { class: 'hc-result-title eg-truncate', title: item.title || item.url }, item.title || item.url),
        EG.el('span', { class: 'hc-result-url eg-truncate', title: item.url }, `${item.url.replace(/^https?:\/\//, '')} · ${item.lastVisitTime ? EG.fmtDate(item.lastVisitTime) : ''}`)));
  }));
  list.hidden = !items.length;
  $('results-bar').hidden = !items.length;
  $('results-empty').hidden = !!items.length;
  $('results-empty').textContent = text ? 'No pages match.' : 'Type a word to search your history.';
  $('select-all').checked = false;
  updateSelection();
}
function selected() { return EG.$$('#results input:checked').map((b) => b.value); }
function updateSelection() {
  const n = selected().length;
  $('delete-selected').disabled = !n;
  $('delete-selected').textContent = n ? `Delete selected (${n})` : 'Delete selected';
}
$('query').addEventListener('input', EG.debounce(runSearch, 250));
$('select-all').addEventListener('change', (e) => {
  for (const box of EG.$$('#results input[type=checkbox]')) box.checked = e.target.checked;
  updateSelection();
});
twoStep($('delete-selected'), async () => {
  const urls = selected();
  for (const url of urls) await chrome.history.deleteUrl({ url });
  EG.toast(`Deleted ${plural(urls.length, 'page')}`, 'ok');
  await runSearch();
  refreshAll();
});

// ------------------------------------------------------------------ keep list + schedule
function renderKeep() {
  const list = $('keep-list');
  list.replaceChildren(...settings.whitelist.map((site) => {
    const del = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: `Stop keeping ${site}`, 'aria-label': `Remove ${site}` });
    del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    del.addEventListener('click', async () => {
      settings.whitelist = settings.whitelist.filter((s) => s !== site);
      await saveSettings();
      renderKeep();
      refreshAll();
    });
    return EG.el('div', { class: 'eg-list-item hc-keep' }, EG.el('span', { class: 'eg-truncate' }, site), del);
  }));
  list.hidden = !settings.whitelist.length;
  $('keep-empty').hidden = !!settings.whitelist.length;
  refreshKeepNote();
}
$('keep-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const site = HC.normalizeSite($('keep-input').value);
  if (!site) { EG.toast('Enter a site like example.com', 'error'); return; }
  if (!settings.whitelist.includes(site)) settings.whitelist = [...settings.whitelist, site].sort();
  $('keep-input').value = '';
  await saveSettings();
  renderKeep();
  EG.toast(`${site} will be kept`, 'ok');
  refreshAll();
});

async function renderSchedule() {
  $('auto').checked = !!settings.autoClean;
  $('auto-days').value = String(settings.autoDays);
  const { lastRun } = await chrome.storage.local.get('lastRun');
  $('last-run').textContent = lastRun ? `Last run: ${EG.fmtDate(lastRun.at)}, ${plural(lastRun.removed, 'page')} deleted.` : '';
}
$('auto').addEventListener('change', async (e) => {
  settings.autoClean = e.target.checked;
  await saveSettings();
  EG.toast(settings.autoClean ? `Older than ${settings.autoDays} days will be deleted automatically` : 'Scheduled cleanup is off', settings.autoClean ? 'ok' : 'info', 2600);
});
$('auto-days').addEventListener('change', async (e) => {
  settings.autoDays = Number(e.target.value) || 30;
  await saveSettings();
});

async function refreshAll() {
  await Promise.all([refreshSiteCard(), refreshRangePreview(), refreshSitePreview()]);
}

(async () => {
  const data = await chrome.storage.local.get('settings');
  settings = { ...HC.DEFAULTS, ...(data.settings || {}) };
  tab = await EG.activeTab();
  EG.tabs(document.querySelector('.eg-tabs'));
  renderKeep();
  renderSchedule();
  showState();
})();
