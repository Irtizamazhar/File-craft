/* Editgoo Read Aloud – splits text into sentence-sized chunks for speech (short chunks avoid long-utterance
   cut-offs and let the page highlight follow along). Classic script: globalThis.EGTtsChunker. No DOM. */
(() => {
  'use strict';
  if (globalThis.EGTtsChunker) return;
  const MAX = 220;
  const END_RE = /[.!?…。！？؟۔]+["'”’)\]]*(?=\s|$)|\n/gu;

  /** Returns [{ start, end, text }] with positions in `text`. Chunks without letters or digits are skipped. */
  function split(text) {
    const source = String(text ?? '');
    const chunks = [];
    const push = (s, e) => {
      while (s < e && /\s/.test(source[s])) s++;
      while (e > s && /\s/.test(source[e - 1])) e--;
      if (e <= s || !/[\p{L}\p{N}]/u.test(source.slice(s, e))) return;
      if (e - s <= MAX) { chunks.push({ start: s, end: e, text: source.slice(s, e) }); return; }
      // Long sentence: break after a comma/semicolon, else at a space, near the limit.
      const win = source.slice(s, s + MAX);
      const marks = [...win.matchAll(/[,;:–—]\s/g)];
      const mark = marks.length ? marks[marks.length - 1] : null;
      let cut;
      if (mark && mark.index > MAX * 0.4) cut = s + mark.index + 1;
      else {
        const space = win.lastIndexOf(' ');
        cut = space > MAX * 0.4 ? s + space : s + MAX;
      }
      push(s, cut);
      push(cut, e);
    };
    let pos = 0;
    END_RE.lastIndex = 0;
    let m;
    while ((m = END_RE.exec(source))) {
      const end = m.index + m[0].length;
      push(pos, end);
      pos = end;
    }
    push(pos, source.length);
    return chunks;
  }

  globalThis.EGTtsChunker = { split, MAX };
})();
