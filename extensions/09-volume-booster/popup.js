'use strict';
// Editgoo Volume Booster – popup: volume of the current tab (0–600%), mute, soft limiter, tabs with sound.
const { $, $$, el } = EG;

const SVG_NS = 'http://www.w3.org/2000/svg';
const PATHS = { // Lucide volume-2 / volume-x (ISC)
  sound: ['M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z', 'M16 9a5 5 0 0 1 0 6', 'M19.364 18.364a9 9 0 0 0 0-12.728'],
  muted: ['M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z', 'm16.5 14.5 5-5', 'm16.5 9.5 5 5'],
};
function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  for (const d of PATHS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

let current = null; // active tab
let boosts = {}; // tabId -> { gain }
let settings = { limiter: true };
let meterTimer = 0;
let dragging = false;
let busy = false;
let pending = null; // { pct, final }

async function send(type, extra = {}) {
  const res = await chrome.runtime.sendMessage({ type, ...extra });
  if (!res?.ok) throw new Error(res?.error || 'The action failed.');
  return res.result;
}

const canBoost = (tab) => !!tab && /^(https?|file):/i.test(tab.url || '');
const isMuted = (tab) => !!tab?.mutedInfo?.muted;
const boostOf = (tab) => (tab && boosts[tab.id]) || null;

const hostOf = (url) => {
  if (/^file:/i.test(url || '')) return 'Local file';
  if (!/^https?:/i.test(url || '')) return (url || 'Page').replace(/\/$/, '').slice(0, 40);
  return EG.hostname(url).replace(/^www\./, '') || 'Page';
};

function favicon(tab) {
  const url = tab.favIconUrl || '';
  const fallback = el('span', { class: 'fav fav-letter', 'aria-hidden': 'true' }, (hostOf(tab.url)[0] || '•').toUpperCase());
  if (!/^(https?:|data:image\/)/i.test(url)) return fallback;
  const img = el('img', { class: 'fav', src: url, alt: '', width: 16, height: 16 });
  img.addEventListener('error', () => img.replaceWith(fallback), { once: true });
  return img;
}

function showError(message) {
  const box = $('#error');
  box.textContent = message || '';
  box.hidden = !message;
}

/** Explains capture errors in plain words. */
function friendly(err) {
  const msg = String(err?.message || err || '');
  if (/active stream|already being captured|another/i.test(msg)) return 'This tab is already being captured, maybe by another extension or a screen-sharing site. Stop that first, then try again.';
  if (/not been invoked|activeTab|permission/i.test(msg)) return 'Chrome needs a fresh click: close this window, click the Volume Booster icon again and choose the volume.';
  if (/chrome pages|cannot be captured|cannot capture/i.test(msg)) return 'Chrome does not allow changing the sound of this page.';
  return msg || 'The volume could not be changed on this tab.';
}

// ---------------------------------------------------------------- render
function labelFor(pct) {
  if (pct === 0) return 'Silent';
  if (pct < 100) return 'Quieter than normal';
  if (pct === 100) return 'Normal volume';
  return `${(pct / 100).toFixed(pct % 100 ? 1 : 0)}× louder`;
}

function renderVolume(pct) {
  const out = $('#volume-value');
  out.textContent = `${pct}%`;
  out.classList.toggle('is-boost', pct > 100);
  $('#volume-label').textContent = labelFor(pct);
  for (const b of $$('#presets [data-pct]')) b.classList.toggle('is-current', Number(b.dataset.pct) === pct);
}

function renderCurrent() {
  const boost = boostOf(current);
  const allowed = canBoost(current);
  $('#current-title').textContent = current ? (current.title || current.url || 'Current tab') : 'No tab';
  $('#current-title').title = current?.title || '';
  const state = boost ? `Boost ${Math.round(boost.gain * 100)}%` : (allowed ? 'Normal volume' : 'Not available on this page');
  $('#current-meta').textContent = current ? `${hostOf(current.url)} · ${isMuted(current) ? 'Muted · ' : ''}${state}` : '';

  const muteBtn = $('#mute');
  const muted = isMuted(current);
  muteBtn.replaceChildren(icon(muted ? 'sound' : 'muted'), muted ? 'Unmute' : 'Mute');
  muteBtn.className = `eg-btn eg-btn-sm ${muted ? 'eg-btn-dark' : ''}`;
  muteBtn.setAttribute('aria-label', muted ? 'Unmute this tab' : 'Mute this tab');
  muteBtn.disabled = !current;

  const pct = boost ? Math.round(boost.gain * 100) : 100;
  if (!dragging) {
    $('#volume').value = String(pct);
    renderVolume(pct);
  }
  $('#volume').disabled = !allowed;
  for (const b of $$('#presets [data-pct]')) b.disabled = !allowed;
  $('#reset').hidden = !boost;
  $('#meter-wrap').hidden = !boost;
  $('#sharing-hint').hidden = !boost;
  if (!allowed && current) showError('Chrome does not allow changing the sound of this page. Open a website or a local file and try again.');
  toggleMeter(!!boost);
}

function renderList(tabs) {
  const list = $('#sound-list');
  list.replaceChildren();
  const shown = tabs.filter((t) => t.audible || isMuted(t) || boosts[t.id]);
  for (const tab of shown) {
    const muted = isMuted(tab);
    const boost = boosts[tab.id];
    const title = tab.title || tab.url;
    const go = el('button', { type: 'button', class: 'row-title eg-truncate', title: `Go to this tab\n${tab.url}` }, title);
    go.addEventListener('click', async () => {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
    });
    const toggle = el('button', {
      type: 'button',
      class: `eg-icon-btn row-toggle${muted ? ' is-muted' : ''}`,
      'aria-label': `${muted ? 'Unmute' : 'Mute'} "${title}"`,
      title: muted ? 'Unmute' : 'Mute',
      'aria-pressed': String(muted),
    }, icon(muted ? 'muted' : 'sound'));
    toggle.addEventListener('click', () => setMuted(tab.id, !muted));
    const badge = boost
      ? el('span', { class: 'eg-badge eg-badge-warn' }, `${Math.round(boost.gain * 100)}%`)
      : el('span', { class: `eg-badge ${muted ? 'eg-badge-muted' : 'eg-badge-ok'}` }, muted ? 'Muted' : 'Playing');
    list.append(el('div', { class: 'eg-list-item sound-row', dataset: { tabId: tab.id, muted: String(muted) } },
      favicon(tab),
      el('div', { class: 'row-text' }, go, el('span', { class: 'row-host' }, hostOf(tab.url))),
      badge,
      toggle));
  }
  list.hidden = !shown.length;
  $('#sound-empty').hidden = !!shown.length;
}

async function refresh() {
  const [tabs, active, state] = await Promise.all([chrome.tabs.query({}), EG.activeTab(), send('state').catch(() => null)]);
  if (state) { boosts = state.boosts || {}; settings = state.settings || settings; }
  current = active ? (tabs.find((t) => t.id === active.id) || active) : null;
  $('#limiter').checked = !!settings.limiter;
  renderCurrent();
  renderList(tabs);
}
const refreshSoon = EG.debounce(refresh, 150);

// ---------------------------------------------------------------- volume changes

async function apply(pct, final) {
  if (!current || !canBoost(current)) return;
  const gain = pct / 100;
  if (boosts[current.id]) {
    if (pct === 100 && final) {
      await send('stop', { tabId: current.id });
      delete boosts[current.id];
    } else {
      await send('gain', { tabId: current.id, gain });
      boosts[current.id] = { gain };
    }
  } else if (pct !== 100) {
    // Needs the click on the toolbar icon that opened this popup (Chrome's rule for tab capture).
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: current.id });
    await send('start', { tabId: current.id, streamId, gain });
    boosts[current.id] = { gain };
  }
}

/** Runs volume changes one after another; while one runs, only the newest request waits. */
async function requestVolume(pct, final) {
  pending = { pct, final: final || (pending?.final && pending.pct === pct) };
  if (busy) return;
  busy = true;
  try {
    while (pending) {
      const job = pending;
      pending = null;
      try {
        await apply(job.pct, job.final);
        showError('');
      } catch (err) {
        showError(friendly(err));
        pending = null;
        break;
      }
    }
  } finally {
    busy = false;
    refresh();
  }
}

async function setMuted(tabId, muted) {
  try {
    await chrome.tabs.update(tabId, { muted });
  } catch (err) {
    EG.toast(err.message || 'Could not change mute.', 'error');
  }
  refresh();
}

// ---------------------------------------------------------------- level meter
function toggleMeter(on) {
  if (on && !meterTimer) meterTimer = setInterval(updateMeter, 200);
  if (!on && meterTimer) { clearInterval(meterTimer); meterTimer = 0; }
}

async function updateMeter() {
  if (!current || !boosts[current.id]) return;
  const lv = await send('levels', { tabId: current.id }).catch(() => null);
  const fill = $('#meter-fill');
  if (!lv) { fill.style.width = '0'; $('#meter-text').textContent = '–'; return; }
  const peak = lv.output;
  fill.style.width = `${Math.min(1, peak) * 100}%`;
  fill.classList.toggle('is-hot', peak >= 0.8 && peak < 0.995);
  fill.classList.toggle('is-clip', peak >= 0.995);
  $('#meter-text').textContent = peak < 0.001 ? 'Silent' : (peak >= 0.995 && !settings.limiter ? 'Clipping – turn on the limiter or lower the volume' : `${(20 * Math.log10(peak)).toFixed(1)} dB`);
}

// ---------------------------------------------------------------- events
document.addEventListener('DOMContentLoaded', () => {
  const range = $('#volume');
  range.addEventListener('pointerdown', () => { dragging = true; });
  range.addEventListener('input', () => {
    const pct = Number(range.value);
    renderVolume(pct);
    requestVolume(pct, false);
  });
  range.addEventListener('change', () => {
    dragging = false;
    requestVolume(Number(range.value), true);
  });
  for (const b of $$('#presets [data-pct]')) {
    b.addEventListener('click', () => {
      const pct = Number(b.dataset.pct);
      range.value = String(pct);
      renderVolume(pct);
      requestVolume(pct, true);
    });
  }
  $('#reset').addEventListener('click', () => {
    range.value = '100';
    renderVolume(100);
    requestVolume(100, true);
  });
  $('#mute').addEventListener('click', () => current && setMuted(current.id, !isMuted(current)));
  $('#limiter').addEventListener('change', async (event) => {
    try {
      settings = await send('limiter', { on: event.target.checked });
      EG.toast(settings.limiter ? 'Soft limiter on' : 'Soft limiter off – loud parts may distort', 'ok');
    } catch (err) {
      EG.toast(err.message, 'error');
    }
  });

  chrome.tabs.onUpdated.addListener((id, info) => { if (info.audible !== undefined || info.mutedInfo || info.title || info.status === 'complete') refreshSoon(); });
  chrome.tabs.onRemoved.addListener(refreshSoon);
  chrome.tabs.onActivated.addListener(refreshSoon);
  refresh();
});
