'use strict';
/* "Daily limit reached" page. Tabs of a site over its limit are sent here by the service worker. */
const TU = self.TimeUtils;
const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const site = TU.normalizeSite(params.get('site') || '');
const from = params.get('from') || '';
const safeFrom = /^https?:\/\//i.test(from) ? from : (site ? `https://${site}/` : '');

async function used() {
  const days = (await chrome.storage.local.get('days')).days || {};
  return TU.usedOn(days, site, TU.dayKey(Date.now()), null, Date.now());
}

async function render() {
  const limits = (await chrome.storage.local.get('limits')).limits || {};
  const minutes = limits[site];
  const ms = await used();
  const left = minutes ? minutes * 60000 - ms : Infinity;
  document.title = `${site} – daily limit reached`;
  $('#minutes').value = minutes || '';
  const midnight = TU.nextMidnight(Date.now());
  $('#reset').textContent = `Your time resets at midnight (in ${TU.fmt(midnight - Date.now())}).`;
  if (minutes && left <= 0) {
    $('#headline').textContent = 'Daily limit reached';
    $('#summary').textContent = `You have spent ${TU.fmt(ms)} on ${site} today. Your limit is ${minutes} minutes a day.`;
    $('#continue').hidden = true;
  } else {
    $('#headline').textContent = minutes ? 'Time left today' : 'No limit for this site';
    $('#summary').textContent = minutes
      ? `${TU.fmt(left)} left on ${site} today (limit ${minutes} minutes, used ${TU.fmt(ms)}).`
      : `${site} has no daily limit now. Used today: ${TU.fmt(ms)}.`;
    $('#continue').hidden = !safeFrom;
    $('#continue').href = safeFrom;
  }
}

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const minutes = Math.round(Number($('#minutes').value));
  if (!(minutes >= 1 && minutes <= 1440)) { EG.toast('Enter minutes between 1 and 1440', 'error'); return; }
  const limits = (await chrome.storage.local.get('limits')).limits || {};
  limits[site] = minutes;
  await chrome.storage.local.set({ limits });
  $('#change-note').textContent = `Saved: ${minutes} minutes a day.`;
  render();
});
$('#remove').addEventListener('click', async () => {
  const limits = (await chrome.storage.local.get('limits')).limits || {};
  delete limits[site];
  await chrome.storage.local.set({ limits });
  $('#change-note').textContent = 'Limit removed.';
  render();
});
$('#close').addEventListener('click', async () => {
  const tab = await chrome.tabs.getCurrent();
  if (tab) chrome.tabs.remove(tab.id); else window.close();
});

if (!site) {
  $('#summary').textContent = 'This page is shown when a website reaches its daily limit.';
  $('#form').hidden = true;
} else {
  render();
}
