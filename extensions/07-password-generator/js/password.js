/* Editgoo Password Generator – generation and strength logic (no DOM, no network).
   Randomness: crypto.getRandomValues with rejection sampling, so every character of the pool is equally likely
   (no modulo bias). Loaded as a classic script by popup.html (window.EGPassword) and by the tests. */
(function (root) {
  'use strict';

  const SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789',
  };
  // Punctuation that most sign-up forms accept (no quotes, backslash, backtick, spaces or angle brackets).
  const DEFAULT_SYMBOLS = '!#$%&()*+,-./:;=?@[]^_{}~';
  // Characters that are easy to confuse when a password is read or typed by hand.
  const LOOK_ALIKE = 'Il1|O0o';
  const MIN_LENGTH = 4;
  const MAX_LENGTH = 128;
  const TYPES = ['upper', 'lower', 'digits', 'symbols'];

  const DEFAULTS = Object.freeze({
    length: 16,
    upper: true,
    lower: true,
    digits: true,
    symbols: true,
    symbolChars: DEFAULT_SYMBOLS,
    noLookAlike: false,
    eachType: true,
  });

  /** Keeps printable ASCII punctuation only (no letters, digits, spaces or duplicates). */
  function cleanSymbols(text) {
    let out = '';
    for (const ch of String(text ?? '')) {
      const code = ch.charCodeAt(0);
      if (ch.length !== 1 || code < 0x21 || code > 0x7e || /[A-Za-z0-9]/.test(ch) || out.includes(ch)) continue;
      out += ch;
    }
    return out;
  }

  function clampLength(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return DEFAULTS.length;
    return Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, n));
  }

  /** Settings object with every field present and valid. Unknown keys are dropped. */
  function normalize(input = {}) {
    const opts = { ...DEFAULTS, ...(input || {}) };
    return {
      length: clampLength(opts.length),
      upper: !!opts.upper,
      lower: !!opts.lower,
      digits: !!opts.digits,
      symbols: !!opts.symbols,
      symbolChars: typeof opts.symbolChars === 'string' ? cleanSymbols(opts.symbolChars) : DEFAULT_SYMBOLS,
      noLookAlike: !!opts.noLookAlike,
      eachType: !!opts.eachType,
    };
  }

  /** Selected character sets after exclusions: [{ type, chars }]. Empty sets are left out. */
  function charSets(input) {
    const opts = normalize(input);
    const sets = [];
    for (const type of TYPES) {
      if (!opts[type]) continue;
      let chars = type === 'symbols' ? opts.symbolChars : SETS[type];
      if (opts.noLookAlike) chars = [...chars].filter((c) => !LOOK_ALIKE.includes(c)).join('');
      if (chars) sets.push({ type, chars });
    }
    return sets;
  }

  // ---- unbiased random integers
  const pool = new Uint32Array(64);
  let poolIndex = pool.length;
  function nextUint32() {
    if (poolIndex >= pool.length) {
      root.crypto.getRandomValues(pool);
      poolIndex = 0;
    }
    return pool[poolIndex++];
  }

  /** Uniform integer in [0, n). Values from the incomplete top range are thrown away (rejection sampling). */
  function randomInt(n) {
    if (!Number.isInteger(n) || n < 1 || n > 0x100000000) throw new RangeError('randomInt: n out of range');
    const limit = Math.floor(0x100000000 / n) * n;
    for (;;) {
      const value = nextUint32();
      if (value < limit) return value % n;
    }
  }

  /**
   * New password. With eachType, passwords that miss a selected type are discarded and drawn again, so the result
   * is uniform over all passwords that contain every selected type.
   */
  function generate(input) {
    const opts = normalize(input);
    const sets = charSets(opts);
    if (!sets.length) throw new Error('Choose at least one character type.');
    const all = sets.map((s) => s.chars).join('');
    for (let attempt = 0; attempt < 100000; attempt++) {
      let out = '';
      for (let i = 0; i < opts.length; i++) out += all[randomInt(all.length)];
      if (!opts.eachType || opts.length < sets.length || sets.every((s) => [...s.chars].some((c) => out.includes(c)))) return out;
    }
    throw new Error('Could not generate a password with these settings.');
  }

  /**
   * Entropy in bits of the generator with these settings (exact for random passwords).
   * Without eachType: length × log2(pool). With eachType, inclusion–exclusion counts the passwords that contain
   * every selected set: Σ over subsets S of (−1)^|S| (pool − |S chars|)^length.
   */
  function entropyBits(input) {
    const opts = normalize(input);
    const sizes = charSets(opts).map((s) => s.chars.length);
    const total = sizes.reduce((a, b) => a + b, 0);
    if (!total) return 0;
    const base = opts.length * Math.log2(total);
    if (!opts.eachType || sizes.length < 2 || opts.length < sizes.length) return base;
    let fraction = 0;
    for (let mask = 0; mask < 1 << sizes.length; mask++) {
      let removed = 0;
      let bits = 0;
      sizes.forEach((size, i) => { if (mask & (1 << i)) { removed += size; bits++; } });
      fraction += (bits % 2 ? -1 : 1) * Math.pow(1 - removed / total, opts.length);
    }
    return fraction > 0 ? base + Math.log2(fraction) : base;
  }

  const LEVELS = [
    { min: 0, label: 'Very weak' },
    { min: 40, label: 'Weak' },
    { min: 60, label: 'Good' },
    { min: 80, label: 'Strong' },
    { min: 100, label: 'Very strong' },
  ];

  /** { level 0..4, label } from entropy bits. */
  function strength(bits) {
    let level = 0;
    LEVELS.forEach((l, i) => { if (bits >= l.min) level = i; });
    return { level, label: LEVELS[level].label };
  }

  /** Plain-language tips for the current settings. */
  function warnings(input) {
    const opts = normalize(input);
    const sets = charSets(opts);
    const bits = entropyBits(opts);
    const list = [];
    if (opts.length < 12) list.push('Use at least 12 characters; 16 or more is better.');
    if (sets.length === 1 && bits < 80) list.push('Add more character types or make it longer.');
    if (opts.symbols && !opts.symbolChars) list.push('The symbol list is empty, so no symbols are used.');
    return list;
  }

  /** Average time to guess by brute force at 10 billion guesses per second (an offline attack on a fast hash). */
  function crackTime(bits) {
    const seconds = Math.pow(2, Math.max(0, bits - 1)) / 1e10;
    const year = 365.25 * 24 * 3600;
    if (seconds < 1) return 'less than a second';
    const units = [[60, 'second'], [3600, 'minute'], [86400, 'hour'], [year, 'day']];
    let prev = 1;
    for (const [limit, name] of units) {
      if (seconds < limit) { const n = Math.floor(seconds / prev); return `${n} ${name}${n === 1 ? '' : 's'}`; }
      prev = limit;
    }
    const years = seconds / year;
    if (years < 1000) { const n = Math.floor(years); return `${n} year${n === 1 ? '' : 's'}`; }
    const big = [[1e3, 'thousand'], [1e6, 'million'], [1e9, 'billion'], [1e12, 'trillion']];
    if (years >= 1e15) return 'more than a thousand trillion years';
    let pick = big[0];
    for (const b of big) if (years >= b[0]) pick = b;
    return `${Math.floor(years / pick[0])} ${pick[1]} years`;
  }

  const api = {
    SETS, DEFAULT_SYMBOLS, LOOK_ALIKE, MIN_LENGTH, MAX_LENGTH, DEFAULTS, TYPES,
    cleanSymbols, normalize, charSets, randomInt, generate, entropyBits, strength, warnings, crackTime,
  };
  root.EGPassword = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
