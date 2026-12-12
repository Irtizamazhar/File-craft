/* Editgoo Video Trimmer – time helpers (classic script, no DOM use; unit tested in Node). */
(function () {
  /** 75.25 → "1:15.25"; 3725.5 → "1:02:05.50". */
  function formatTime(seconds, decimals = 2) {
    const total = Math.max(0, Number(seconds) || 0);
    const factor = 10 ** decimals;
    const rounded = Math.round(total * factor) / factor;
    const h = Math.floor(rounded / 3600);
    const m = Math.floor((rounded % 3600) / 60);
    const s = rounded - h * 3600 - m * 60;
    const sec = s.toFixed(decimals).padStart(decimals ? decimals + 3 : 2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
  }

  /** Accepts "12", "12.5", "1:05", "1:05.25", "1:02:05.5" (also with a comma as decimal mark). Returns seconds or NaN. */
  function parseTime(text) {
    const value = String(text ?? '').trim().replace(',', '.');
    if (!/^\d+(?::\d{1,2}){0,2}(?:\.\d+)?$/.test(value) && !/^\d*\.\d+$/.test(value)) return NaN;
    const parts = value.split(':');
    let seconds = 0;
    for (const part of parts) seconds = seconds * 60 + Number(part);
    if (parts.length > 1 && parts.slice(1).some((p) => Number(p.split('.')[0]) >= 60)) return NaN;
    return seconds;
  }

  /** Keep start < end inside [0, duration] with at least minLength seconds between them. */
  function clampRange(start, end, duration, minLength = 0.1, moved = 'end') {
    const d = Math.max(0, Number(duration) || 0);
    const min = Math.min(minLength, d);
    let s = Math.min(Math.max(0, Number(start) || 0), d);
    let e = Math.min(Math.max(0, Number.isFinite(Number(end)) ? Number(end) : d), d);
    if (e - s < min) {
      if (moved === 'start') { s = Math.max(0, e - min); if (e - s < min) e = Math.min(d, s + min); }
      else { e = Math.min(d, s + min); if (e - s < min) s = Math.max(0, e - min); }
    }
    return { start: s, end: e };
  }

  /** "holiday.final.MOV" + "mp4" → "holiday.final-trimmed.mp4" */
  function outputName(fileName, ext) {
    const base = String(fileName || 'video').replace(/\.[^.\\/]{1,5}$/, '') || 'video';
    return `${base}-trimmed.${ext}`;
  }

  /** WebM input stays WebM; everything else becomes MP4. */
  function outputKind(mimeType) {
    return /^(video|audio)\/webm/i.test(String(mimeType || '')) ? { ext: 'webm', mime: 'video/webm', label: 'WebM' } : { ext: 'mp4', mime: 'video/mp4', label: 'MP4' };
  }

  globalThis.EGTrim = { formatTime, parseTime, clampRange, outputName, outputKind };
})();
