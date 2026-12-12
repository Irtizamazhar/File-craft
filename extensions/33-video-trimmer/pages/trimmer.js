/* Editgoo Video Trimmer: Mediabunny (MPL-2.0) reads the file and writes the trimmed copy with Chrome's WebCodecs.
 * Everything runs in this tab; the video is never uploaded. */
import * as MB from '../lib/mediabunny.min.mjs';

// Mediabunny normally starts helper workers from blob: URLs, which the extension page policy blocks.
// Point it at the copy of its worker script that ships with the extension instead.
globalThis[Symbol.for('mediabunny:workerUrl')] = new URL('../lib/mediabunny.worker.js', import.meta.url).href;

const { EG, EGTrim } = globalThis;
const $ = (id) => document.getElementById(id);
const MIN_LENGTH = 0.1;
const fmt = (s) => EGTrim.formatTime(s);
const videoEl = $('video');

const st = {
  file: null,
  input: null,
  duration: 0,
  start: 0,
  end: 0,
  kind: null,
  url: '',
  conversion: null,
  previewing: false,
  token: 0,
  cancelRequested: false,
};

function showError(message) {
  $('error').textContent = message || '';
  $('error').hidden = !message;
}
function setResult(message, type = '') {
  const r = $('result');
  r.className = `eg-notice${type ? ` eg-notice-${type}` : ''}`;
  r.textContent = message || '';
  r.hidden = !message;
}

/* ---------- opening ---------- */

async function openFile(file) {
  if (!file) return;
  if (st.conversion) { EG.toast('Wait for the export to finish, or cancel it first.', 'error'); return; }
  showError('');
  setResult('');
  const token = ++st.token;
  const fail = (message) => { if (token === st.token) showError(message); };
  let input;
  try {
    input = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS });
    await input.getFormat();
  } catch {
    input?.dispose?.();
    fail(`“${file.name}” is not a video file this trimmer can read. Use an MP4, MOV, WebM or MKV video.`);
    return;
  }
  let video;
  let audio;
  let duration;
  let mime;
  try {
    video = await input.getPrimaryVideoTrack();
    if (!video) { input.dispose?.(); fail(`“${file.name}” has no video track (it may be an audio file).`); return; }
    audio = await input.getPrimaryAudioTrack().catch(() => null);
    duration = await input.computeDuration();
    mime = await input.getMimeType().catch(() => file.type);
  } catch (err) {
    input.dispose?.();
    fail(`“${file.name}” could not be read: ${err?.message || err}`);
    return;
  }
  if (!(duration > 0)) { input.dispose?.(); fail(`“${file.name}” has no playable length.`); return; }
  if (token !== st.token) { input.dispose?.(); return; }

  stopPreview();
  st.input?.dispose?.();
  if (st.url) URL.revokeObjectURL(st.url);
  Object.assign(st, { file, input, duration, start: 0, end: duration, kind: EGTrim.outputKind(mime) });
  st.url = URL.createObjectURL(file);

  $('empty').hidden = true;
  $('editor').hidden = false;
  $('open-btn').hidden = false;
  $('no-preview').hidden = true;
  const size = video.displayWidth && video.displayHeight ? ` · ${video.displayWidth}×${video.displayHeight}` : '';
  $('info').textContent = `${file.name} · ${fmt(duration)}${size} · ${video.codec || 'unknown video codec'}${audio ? ` + ${audio.codec || 'audio'}` : ' · no sound'} · ${EG.fmtBytes(file.size)}`;
  $('format-note').textContent = `Saves as ${st.kind.label}: ${EGTrim.outputName(file.name, st.kind.ext)}`;
  videoEl.src = st.url;
  videoEl.currentTime = 0;
  updateUi();
  filmstrip(video, token);
}

videoEl.addEventListener('error', () => { if (st.file) $('no-preview').hidden = false; });

async function filmstrip(track, token) {
  const strip = $('strip');
  strip.replaceChildren();
  try {
    if (!(await track.canDecode())) return;
    const count = Math.max(4, Math.min(12, Math.round($('timeline').clientWidth / 90)));
    const first = await track.getFirstTimestamp();
    const span = Math.max(0.001, st.duration - first);
    const times = Array.from({ length: count }, (_, i) => first + (span * (i + 0.5)) / count);
    const height = 96;
    const width = Math.max(32, Math.round((height * (track.displayWidth || 16)) / (track.displayHeight || 9)));
    const sink = new MB.CanvasSink(track, { width, height, fit: 'cover', poolSize: 0 });
    for await (const wrapped of sink.canvasesAtTimestamps(times)) {
      if (token !== st.token) return;
      if (!wrapped) continue;
      const c = document.createElement('canvas');
      c.width = wrapped.canvas.width;
      c.height = wrapped.canvas.height;
      c.getContext('2d').drawImage(wrapped.canvas, 0, 0);
      strip.append(c);
    }
  } catch {
    /* No thumbnails (for example a codec Chrome cannot decode); the timeline still works. */
  }
}

/* ---------- selection ---------- */

function setRange(start, end, moved) {
  const r = EGTrim.clampRange(start, end, st.duration, MIN_LENGTH, moved);
  st.start = r.start;
  st.end = r.end;
  updateUi();
}

function updateUi() {
  const d = st.duration || 1;
  const pct = (t) => `${(Math.min(Math.max(t / d, 0), 1) * 100).toFixed(3)}%`;
  $('shade-left').style.width = pct(st.start);
  $('shade-right').style.width = `${(100 - (st.end / d) * 100).toFixed(3)}%`;
  $('range').style.left = pct(st.start);
  $('range').style.width = `${(((st.end - st.start) / d) * 100).toFixed(3)}%`;
  $('handle-start').style.left = pct(st.start);
  $('handle-end').style.left = pct(st.end);
  for (const [id, v] of [['handle-start', st.start], ['handle-end', st.end]]) {
    $(id).setAttribute('aria-valuemax', st.duration.toFixed(2));
    $(id).setAttribute('aria-valuenow', v.toFixed(2));
    $(id).setAttribute('aria-valuetext', fmt(v));
  }
  if (document.activeElement !== $('start')) { $('start').value = fmt(st.start); $('start').classList.remove('is-invalid'); }
  if (document.activeElement !== $('end')) { $('end').value = fmt(st.end); $('end').classList.remove('is-invalid'); }
  $('length').textContent = fmt(st.end - st.start);
  updatePlayhead();
}

function updatePlayhead() {
  const d = st.duration || 1;
  const t = videoEl.currentTime || 0;
  $('playhead').style.left = `${(Math.min(Math.max(t / d, 0), 1) * 100).toFixed(3)}%`;
  $('current').textContent = fmt(t);
}

function timeAt(clientX) {
  const r = $('timeline').getBoundingClientRect();
  return Math.min(Math.max((clientX - r.left) / r.width, 0), 1) * st.duration;
}

function seek(t) {
  if (!st.file) return;
  videoEl.currentTime = Math.min(Math.max(t, 0), st.duration);
  updatePlayhead();
}

function startDrag(e, which) {
  e.preventDefault();
  e.stopPropagation();
  stopPreview();
  videoEl.pause();
  const el = e.currentTarget;
  el.setPointerCapture(e.pointerId);
  el.focus();
  const move = (ev) => {
    const t = timeAt(ev.clientX);
    if (which === 'start') setRange(t, st.end, 'start');
    else setRange(st.start, t, 'end');
    seek(which === 'start' ? st.start : st.end);
  };
  const up = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}
$('handle-start').addEventListener('pointerdown', (e) => startDrag(e, 'start'));
$('handle-end').addEventListener('pointerdown', (e) => startDrag(e, 'end'));
$('timeline').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.vt-handle')) return;
  stopPreview();
  seek(timeAt(e.clientX));
});

for (const which of ['start', 'end']) {
  $(`handle-${which}`).addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 1 : 0.1;
    const cur = which === 'start' ? st.start : st.end;
    let t = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') t = cur - step;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') t = cur + step;
    else if (e.key === 'Home') t = 0;
    else if (e.key === 'End') t = st.duration;
    if (t === null) return;
    e.preventDefault();
    if (which === 'start') setRange(t, st.end, 'start');
    else setRange(st.start, t, 'end');
    seek(which === 'start' ? st.start : st.end);
  });
  const field = $(which);
  field.addEventListener('change', () => {
    const t = EGTrim.parseTime(field.value);
    if (!Number.isFinite(t)) {
      field.classList.add('is-invalid');
      showError(`“${field.value}” is not a time. Use minutes:seconds, for example 1:05.5, or seconds, for example 65.5.`);
      return;
    }
    showError('');
    field.classList.remove('is-invalid');
    if (which === 'start') setRange(t, st.end, 'start');
    else setRange(st.start, t, 'end');
    field.value = fmt(which === 'start' ? st.start : st.end);
    seek(which === 'start' ? st.start : st.end);
  });
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter') field.dispatchEvent(new Event('change')); });
  field.addEventListener('blur', () => { if (!field.classList.contains('is-invalid')) field.value = fmt(which === 'start' ? st.start : st.end); });
  $(`set-${which}`).addEventListener('click', () => {
    const t = videoEl.currentTime || 0;
    if (which === 'start') setRange(t, st.end, 'start');
    else setRange(st.start, t, 'end');
  });
}

/* ---------- playback ---------- */

let rafId = 0;
function tick() {
  updatePlayhead();
  if (st.previewing && videoEl.currentTime >= st.end - 0.01) {
    videoEl.pause();
    videoEl.currentTime = st.end;
    st.previewing = false;
    updatePlayhead();
  }
  rafId = videoEl.paused ? 0 : requestAnimationFrame(tick);
}
videoEl.addEventListener('play', () => { $('play').classList.add('is-playing'); $('play').setAttribute('aria-label', 'Pause'); if (!rafId) rafId = requestAnimationFrame(tick); });
videoEl.addEventListener('pause', () => { $('play').classList.remove('is-playing'); $('play').setAttribute('aria-label', 'Play'); updatePlayhead(); });
videoEl.addEventListener('timeupdate', () => { if (!rafId) tick(); });
videoEl.addEventListener('seeked', updatePlayhead);

function stopPreview() { st.previewing = false; }

$('play').addEventListener('click', () => {
  if (!st.file) return;
  stopPreview();
  if (videoEl.paused) videoEl.play().catch(() => { $('no-preview').hidden = false; });
  else videoEl.pause();
});
$('preview').addEventListener('click', async () => {
  if (!st.file) return;
  videoEl.pause();
  videoEl.currentTime = st.start;
  st.previewing = true;
  try { await videoEl.play(); } catch { st.previewing = false; $('no-preview').hidden = false; }
});

/* ---------- export ---------- */

const REASONS = {
  undecodable_source_codec: (t) => `Chrome cannot decode the ${t.type} (${t.codec || 'unknown codec'}) on this computer`,
  no_encodable_target_codec: (t) => `Chrome cannot encode ${t.type} in a format that fits this file type on this computer`,
  cannot_copy: (t) => `the ${t.type} cannot be copied without re-encoding (choose “Exact cut”)`,
  unknown_source_codec: (t) => `the ${t.type} codec is not recognised`,
};
const reasonText = (d) => (REASONS[d.reason] || ((t) => `the ${t.type} track was skipped (${d.reason})`))(d.track);

function setBusy(on) {
  $('export').disabled = on;
  $('progress-wrap').hidden = !on;
  $('cancel').disabled = !on;
  for (const el of document.querySelectorAll('input[name=mode]')) el.disabled = on;
  if (on) { $('progress-bar').style.width = '0%'; $('progress-text').textContent = '0%'; }
}

async function exportClip() {
  if (!st.input || st.conversion) return;
  showError('');
  setResult('');
  stopPreview();
  videoEl.pause();
  const exact = document.querySelector('input[name=mode]:checked').value === 'exact';
  const kind = st.kind;
  const output = new MB.Output({
    format: kind.ext === 'webm' ? new MB.WebMOutputFormat() : new MB.Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new MB.BufferTarget(),
  });
  let conversion;
  st.cancelRequested = false;
  setBusy(true);
  try {
    conversion = await MB.Conversion.init({ input: st.input, output, trim: { start: st.start, end: st.end }, copy: exact ? false : undefined, showWarnings: false });
  } catch (err) {
    setBusy(false);
    showError(`This video cannot be trimmed here: ${err?.message || err}`);
    return;
  }
  if (st.cancelRequested) {
    setBusy(false);
    setResult('Export cancelled. Nothing was saved.');
    return;
  }
  if (!conversion.isValid) {
    setBusy(false);
    const reasons = conversion.discardedTracks.map(reasonText);
    showError(`This video cannot be trimmed here: ${reasons.join('; ') || 'no track can be written'}.`);
    return;
  }
  const dropped = conversion.discardedTracks.filter((d) => d.reason !== 'discarded_by_user' && d.track.type !== 'video');
  st.conversion = conversion;
  conversion.onProgress = (p) => {
    const pct = Math.round(Math.min(Math.max(p, 0), 1) * 100);
    $('progress-bar').style.width = `${pct}%`;
    $('progress-text').textContent = `${pct}%`;
  };
  try {
    await conversion.execute();
    const buffer = output.target.buffer;
    const name = EGTrim.outputName(st.file.name, kind.ext);
    EG.download(name, new Blob([buffer], { type: kind.mime }));
    const note = dropped.length ? ` Not included: ${dropped.map(reasonText).join('; ')}.` : '';
    setResult(`Saved ${name} (${fmt(st.end - st.start)}, ${EG.fmtBytes(buffer.byteLength)}).${note}`, dropped.length ? 'warn' : 'ok');
  } catch (err) {
    if (err?.name === 'ConversionCanceledError' || (MB.ConversionCanceledError && err instanceof MB.ConversionCanceledError)) setResult('Export cancelled. Nothing was saved.');
    else showError(`The export failed: ${err?.message || err}`);
  } finally {
    st.conversion = null;
    setBusy(false);
  }
}
$('export').addEventListener('click', exportClip);
$('cancel').addEventListener('click', () => { st.cancelRequested = true; st.conversion?.cancel(); $('cancel').disabled = true; });

/* ---------- files ---------- */

$('choose-btn').addEventListener('click', () => $('file').click());
$('open-btn').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (e) => { openFile(e.target.files[0]); e.target.value = ''; });
document.addEventListener('dragover', (e) => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  document.body.classList.add('drag-over');
});
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('drag-over'); });
document.addEventListener('drop', (e) => {
  if (!e.dataTransfer.files.length) return;
  e.preventDefault();
  document.body.classList.remove('drag-over');
  openFile(e.dataTransfer.files[0]);
});
window.addEventListener('beforeunload', (e) => { if (st.conversion) e.preventDefault(); });

// Read-only view of the current state for automated tests.
globalThis.EGTrimmerState = () => ({ start: st.start, end: st.end, duration: st.duration, kind: st.kind, file: st.file?.name || null, busy: !!st.conversion, previewing: st.previewing });
