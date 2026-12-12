/* Editgoo Image to Text – the bundled OCR languages (lib/lang/<code>.traineddata.gz). Classic script: self.EGLangs. */
(function (root) {
  'use strict';
  const LANGS = [
    { code: 'eng', name: 'English', rtl: false },
    { code: 'urd', name: 'Urdu', rtl: true },
    { code: 'ara', name: 'Arabic', rtl: true },
    { code: 'hin', name: 'Hindi', rtl: false },
    { code: 'fra', name: 'French', rtl: false },
    { code: 'deu', name: 'German', rtl: false },
    { code: 'spa', name: 'Spanish', rtl: false },
  ];
  const CODES = LANGS.map((l) => l.code);
  /** Keeps known codes only, in the list order; falls back to English. */
  function normalize(codes) {
    const set = new Set(Array.isArray(codes) ? codes : String(codes || '').split('+'));
    const out = CODES.filter((c) => set.has(c));
    return out.length ? out : ['eng'];
  }
  const names = (codes) => normalize(codes).map((c) => LANGS.find((l) => l.code === c).name);
  root.EGLangs = { LANGS, CODES, normalize, names };
})(typeof self !== 'undefined' ? self : globalThis);
