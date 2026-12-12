'use strict';
// Read Aloud popup: starts reading in the current tab and controls the speech queue in the service worker.
// The worker keeps speaking after the popup closes; its state is mirrored in chrome.storage.session.

const $ = (id) => document.getElementById(id);
const send = (cmd, extra = {}) => chrome.runtime.sendMessage({ target: 'egtts-bg', cmd, ...extra });
const ERRORS = {
  'no-selection': 'Select some text on the page first, then click “Read selection”.',
  'no-text': 'No readable text was found on this page.',
  blocked: 'Chrome does not allow extensions on this page (for example chrome:// pages, the Web Store or the PDF viewer). Select text and use the right-click “Read aloud” instead.',
};

function showError(text) {
  const box = $('error');
  box.textContent = text || '';
  box.hidden = !text;
}

function render(state) {
  const status = state?.status || 'idle';
  const total = state?.total || 0;
  const active = status === 'speaking' || status === 'paused';
  const label = { idle: total ? 'Finished' : 'Ready', speaking: 'Reading', paused: 'Paused', error: 'Error' }[status] || 'Ready';
  const badge = $('status');
  badge.textContent = label;
  badge.className = `eg-badge ${status === 'idle' ? 'eg-badge-muted' : status}`;
  $('progress-text').textContent = total ? `Sentence ${Math.min(total, (state.index || 0) + 1)} of ${total}` : '';
  $('progress').style.width = total ? `${(((state.index || 0) + (status === 'idle' ? 1 : 0)) / total) * 100}%` : '0';
  if (state?.text && active) $('sentence').textContent = state.text;
  else if (status === 'error') $('sentence').textContent = state.error || 'The speech engine reported an error.';
  else if (status === 'idle' && total) $('sentence').textContent = 'Done. Choose “Read page” or “Read selection” to start again.';
  const play = $('playpause');
  play.disabled = !active && !(status === 'idle' && total);
  play.classList.toggle('is-paused', status !== 'speaking');
  $('playpause-label').textContent = status === 'speaking' ? 'Pause' : status === 'paused' ? 'Resume' : 'Replay';
  play.setAttribute('aria-label', $('playpause-label').textContent);
  for (const id of ['stop', 'prev', 'next']) $(id).disabled = !active;
}

async function refresh() {
  const res = await send('state').catch(() => null);
  if (res?.ok) render(res.state);
  return res;
}

async function read(mode) {
  showError('');
  const tab = await EG.activeTab();
  if (!tab || !EG.canScript(tab.url)) { showError(ERRORS.blocked); return; }
  const res = await send('read', { tabId: tab.id, mode }).catch((err) => ({ ok: false, error: String(err) }));
  if (!res?.ok) showError(ERRORS[res?.reason] || res?.error || 'Could not start reading.');
  refresh();
}

$('read-page').addEventListener('click', () => read('page'));
$('read-selection').addEventListener('click', () => read('selection'));
$('stop').addEventListener('click', async () => { await send('stop'); refresh(); });
$('prev').addEventListener('click', async () => { await send('prev'); refresh(); });
$('next').addEventListener('click', async () => { await send('next'); refresh(); });
$('playpause').addEventListener('click', async () => {
  const res = await send('state');
  const status = res?.state?.status;
  if (status === 'speaking') await send('pause');
  else if (status === 'paused') await send('resume');
  else if (res?.state?.total) await send('replay'); // read the last text again from the start
  refresh();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && changes.ttsState) refresh();
});

// ----- settings
const fmt = { rate: (v) => `${Number(v).toFixed(1)}×`, pitch: (v) => Number(v).toFixed(1), volume: (v) => `${Math.round(v * 100)}%` };
for (const key of ['rate', 'pitch', 'volume']) {
  const input = $(key);
  input.addEventListener('input', () => { $(`${key}-out`).textContent = fmt[key](input.value); });
  input.addEventListener('change', () => send('settings', { settings: { [key]: Number(input.value) } }));
}
$('voice').addEventListener('change', () => send('settings', { settings: { voiceName: $('voice').value } }));

function languageName(code) {
  try { return new Intl.DisplayNames([navigator.language || 'en'], { type: 'language' }).of(code) || code; } catch { return code || 'Other'; }
}

async function loadVoices(selected) {
  const voices = await chrome.tts.getVoices().catch(() => []);
  const select = $('voice');
  const groups = new Map();
  for (const v of voices) {
    if (!v.voiceName) continue;
    const lang = v.lang || '';
    if (!groups.has(lang)) groups.set(lang, []);
    groups.get(lang).push(v);
  }
  const sorted = [...groups.entries()].sort((a, b) => languageName(a[0]).localeCompare(languageName(b[0])));
  for (const [lang, list] of sorted) {
    const group = EG.el('optgroup', { label: lang ? `${languageName(lang)} (${lang})` : 'Other' });
    for (const v of list.sort((a, b) => a.voiceName.localeCompare(b.voiceName))) {
      group.append(EG.el('option', { value: v.voiceName }, `${v.voiceName}${v.remote ? ' (online)' : ''}`));
    }
    select.append(group);
  }
  select.value = selected && voices.some((v) => v.voiceName === selected) ? selected : '';
  $('voice-hint').hidden = voices.length > 0;
}

(async () => {
  const res = await refresh();
  const settings = res?.settings || { rate: 1, pitch: 1, volume: 1, voiceName: '' };
  for (const key of ['rate', 'pitch', 'volume']) {
    $(key).value = settings[key];
    $(`${key}-out`).textContent = fmt[key](settings[key]);
  }
  await loadVoices(settings.voiceName);
})();
