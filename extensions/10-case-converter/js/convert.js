/* Editgoo Case Converter – pure text converters (no DOM, no network).
   Classic script: defines globalThis.EGCase in the popup, the service worker (importScripts) and injected pages.
   Works with any script: letters without case (Urdu, Arabic, Chinese…) are left as they are. */
(() => {
  'use strict';
  if (globalThis.EGCase) return;

  const CASES = [
    { id: 'upper', label: 'UPPERCASE', group: 'text' },
    { id: 'lower', label: 'lowercase', group: 'text' },
    { id: 'title', label: 'Title Case', group: 'text' },
    { id: 'sentence', label: 'Sentence case', group: 'text' },
    { id: 'camel', label: 'camelCase', group: 'code' },
    { id: 'snake', label: 'snake_case', group: 'code' },
    { id: 'kebab', label: 'kebab-case', group: 'code' },
  ];

  // Articles, short conjunctions and short prepositions stay lowercase in Title Case (unless first or last).
  const SMALL_WORDS = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'as', 'at', 'by', 'in', 'of', 'off', 'on', 'per', 'to', 'up', 'via', 'vs', 'v']);

  // A word: letters/marks/digits, optionally joined by apostrophes (don't, l'été).
  const WORD_RE = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu;
  // Characters after which the next word starts a new phrase in Title Case.
  const PHRASE_BREAK_RE = /[:.!?;—–|]|\s-\s/u;
  const SENTENCE_END_RE = /[.!?…。！？؟۔]+["'”’)\]]*(?=\s|$)|\n/gu;

  const hasLower = (s) => /\p{Ll}/u.test(s);
  const hasUpper = (s) => /\p{Lu}/u.test(s);
  /** Upper-case letters after the first letter: NASA, iPhone, McDonald, JavaScript. */
  const hasInnerCaps = (word) => /\p{Lu}/u.test([...word].slice(1).join(''));
  const capitalize = (word) => word.replace(/\p{L}/u, (ch) => ch.toUpperCase());

  function upper(text) { return text.toUpperCase(); }
  function lower(text) { return text.toLowerCase(); }

  function titleLine(line) {
    const words = [...line.matchAll(WORD_RE)];
    if (!words.length) return line;
    let out = '';
    let last = 0;
    words.forEach((m, i) => {
      const gapBefore = line.slice(i ? words[i - 1].index + words[i - 1][0].length : 0, m.index);
      const gapAfter = line.slice(m.index + m[0].length, i + 1 < words.length ? words[i + 1].index : line.length);
      const first = i === 0 || PHRASE_BREAK_RE.test(gapBefore);
      const lastWord = i === words.length - 1 || PHRASE_BREAK_RE.test(gapAfter);
      const word = m[0];
      let next;
      if (hasInnerCaps(word)) next = word; // keep acronyms and brand spellings (NASA, iPhone)
      else {
        const low = word.toLowerCase();
        // A word right after a hyphen ("up-to-date") is part of a compound: small words stay small there too.
        next = !first && !lastWord && SMALL_WORDS.has(low) ? low : capitalize(low);
      }
      out += line.slice(last, m.index) + next;
      last = m.index + word.length;
    });
    return out + line.slice(last);
  }

  function title(text) {
    // Each line is treated as its own title. A line written in capitals only is lowered first.
    return text.replace(/[^\r\n]+/g, (line) => titleLine(hasLower(line) ? line : line.toLowerCase()));
  }

  function splitSentences(text) {
    const parts = [];
    let start = 0;
    SENTENCE_END_RE.lastIndex = 0;
    let m;
    while ((m = SENTENCE_END_RE.exec(text))) {
      const end = m.index + m[0].length;
      if (end > start) parts.push(text.slice(start, end));
      start = end;
      if (m[0].length === 0) SENTENCE_END_RE.lastIndex++;
    }
    if (start < text.length) parts.push(text.slice(start));
    return parts;
  }

  function sentence(text) {
    return splitSentences(text).map((part) => {
      let body;
      if (!hasLower(part)) body = part.toLowerCase(); // sentence written in capitals
      else {
        body = part.replace(WORD_RE, (word) => {
          if (/^I(['’](m|ve|ll|d|re|s))?$/.test(word)) return word; // English "I", "I'm" as the writer typed it
          if (hasInnerCaps(word)) return word; // NASA, iPhone
          return word.toLowerCase();
        });
      }
      // Upper-case the first letter of the sentence (after spaces, quotes or brackets; not after a digit).
      return body.replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (all, pre, ch) => pre + ch.toUpperCase());
    }).join('');
  }

  /** Split an identifier or phrase into words: spaces, punctuation, _ and -, and camel humps (fooBar, XMLHttp). */
  function words(line) {
    const spaced = line
      .replace(/['’]/g, '')
      .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
      .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2');
    return spaced.match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  }

  // Code cases work line by line so a list of names stays a list.
  const perLine = (fn) => (text) => text.split(/(\r?\n)/).map((seg, i) => (i % 2 ? seg : fn(words(seg)))).join('');
  const camel = perLine((w) => w.map((x, i) => (i ? capitalize(x.toLowerCase()) : x.toLowerCase())).join(''));
  const snake = perLine((w) => w.map((x) => x.toLowerCase()).join('_'));
  const kebab = perLine((w) => w.map((x) => x.toLowerCase()).join('-'));

  const FUNCS = { upper, lower, title, sentence, camel, snake, kebab };

  function convert(caseId, text) {
    const fn = FUNCS[caseId];
    if (!fn) throw new Error(`Unknown case: ${caseId}`);
    return fn(String(text ?? ''));
  }

  function counts(text) {
    const value = String(text ?? '');
    return {
      characters: [...value].length,
      words: (value.match(WORD_RE) || []).length,
      lines: value ? value.split(/\r\n|\r|\n/).length : 0,
    };
  }

  const label = (caseId) => (CASES.find((c) => c.id === caseId) || {}).label || caseId;

  globalThis.EGCase = { CASES, convert, counts, label, words, splitSentences, hasUpper };
})();
