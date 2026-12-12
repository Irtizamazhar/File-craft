/* Editgoo Text Compare – diff model built on jsdiff (global Diff, BSD-3-Clause). No DOM, no network.
   Classic script: defines globalThis.EGTextDiff. Used by the popup, the full page and the Node tests. */
(() => {
  'use strict';
  if (globalThis.EGTextDiff) return;

  const WS_RE = /^\s+$/u;
  // Words mode tokens: runs of whitespace, words (letters, marks, digits, _), or single symbols.
  const WORD_TOKEN_RE = /\s+|[\p{L}\p{M}\p{N}_]+|[^\s\p{L}\p{M}\p{N}_]/gu;
  const UNITS = { lines: ['line', 'lines'], words: ['word', 'words'], chars: ['character', 'characters'] };

  const normalizeNewlines = (text) => String(text ?? '').replace(/\r\n?/g, '\n');

  function tokenize(text, mode) {
    if (mode === 'lines') {
      if (!text) return [];
      const lines = text.split('\n');
      if (text.endsWith('\n')) lines.pop(); // a final line break does not start a new line
      return lines;
    }
    if (mode === 'words') return text.match(WORD_TOKEN_RE) || [];
    return Array.from(text); // characters = Unicode code points
  }

  function makeComparator(mode, { ignoreCase, ignoreWhitespace }) {
    if (!ignoreCase && !ignoreWhitespace) return undefined;
    const norm = (token) => {
      let value = token;
      if (ignoreWhitespace) value = mode === 'lines' ? value.replace(/\s+/g, ' ').trim() : (WS_RE.test(value) ? ' ' : value);
      if (ignoreCase) value = value.toLowerCase();
      return value;
    };
    return (left, right) => left === right || norm(left) === norm(right);
  }

  /** Turn jsdiff change objects into ops that keep the exact old AND new tokens (by position). */
  function buildOps(changes, oldTokens, newTokens, ignorable) {
    const ops = [];
    let i = 0;
    let j = 0;
    for (const change of changes) {
      const n = change.count || 0;
      if (change.added) { ops.push({ type: 'insert', old: [], new: newTokens.slice(j, j + n) }); j += n; }
      else if (change.removed) { ops.push({ type: 'delete', old: oldTokens.slice(i, i + n), new: [] }); i += n; }
      else { ops.push({ type: 'equal', old: oldTokens.slice(i, i + n), new: newTokens.slice(j, j + n) }); i += n; j += n; }
    }
    if (ignorable) {
      // With "ignore whitespace", changes made only of whitespace (or blank lines) are not differences.
      for (const op of ops) if (op.type !== 'equal' && [...op.old, ...op.new].every(ignorable)) op.ignored = true;
    }
    return ops;
  }

  function statsOf(ops, mode) {
    let added = 0;
    let removed = 0;
    const countable = mode === 'words' ? (t) => !WS_RE.test(t) : () => true;
    for (const op of ops) {
      if (op.type === 'equal' || op.ignored) continue;
      if (op.type === 'insert') added += op.new.filter(countable).length;
      else removed += op.old.filter(countable).length;
    }
    return { added, removed };
  }

  /**
   * Compare two texts. opts: { mode: 'lines'|'words'|'chars', ignoreCase, ignoreWhitespace, timeout (ms) }.
   * Returns { ok, mode, ops: [{type:'equal'|'delete'|'insert', old:[], new:[], ignored?}], stats:{added, removed}, identical }
   * or { ok: false, reason: 'timeout' } when the texts are too different to compare in time.
   */
  function compare(oldText, newText, opts = {}) {
    const mode = UNITS[opts.mode] ? opts.mode : 'lines';
    const oldTokens = tokenize(normalizeNewlines(oldText), mode);
    const newTokens = tokenize(normalizeNewlines(newText), mode);
    const options = { timeout: opts.timeout ?? 4000 };
    const comparator = makeComparator(mode, opts);
    if (comparator) options.comparator = comparator;
    const changes = globalThis.Diff.diffArrays(oldTokens, newTokens, options);
    if (!changes) return { ok: false, reason: 'timeout', mode };
    const ignorable = opts.ignoreWhitespace ? (mode === 'lines' ? (t) => !t.trim() : (t) => WS_RE.test(t)) : null;
    const ops = buildOps(changes, oldTokens, newTokens, ignorable);
    const stats = statsOf(ops, mode);
    const identical = ops.every((op) => op.type === 'equal' || op.ignored);
    return { ok: true, mode, ops, stats, identical };
  }

  /** Word-level differences inside one changed line; null when the two lines have too little in common. */
  function lineInline(oldLine, newLine, opts = {}) {
    const res = compare(oldLine, newLine, { mode: 'words', ignoreCase: opts.ignoreCase, ignoreWhitespace: opts.ignoreWhitespace, timeout: 250 });
    if (!res.ok) return null;
    let same = 0;
    for (const op of res.ops) if (op.type === 'equal') same += op.old.join('').trim().length;
    const total = oldLine.trim().length + newLine.trim().length;
    if (!total || (2 * same) / total < 0.3) return null;
    return res.ops;
  }

  /**
   * Rows for line views. kind: 'equal' | 'change' | 'ignored'. Change blocks pair removed and added lines
   * in order (row.inline = word ops when the pair is similar enough).
   */
  function lineRows(result, opts = {}) {
    const rows = [];
    let oldNo = 1;
    let newNo = 1;
    const ops = result.ops;
    for (let k = 0; k < ops.length; k++) {
      const op = ops[k];
      if (op.type === 'equal') {
        op.old.forEach((line, x) => rows.push({ kind: 'equal', oldNo: oldNo++, newNo: newNo++, oldText: line, newText: op.new[x] }));
        continue;
      }
      if (op.ignored) {
        if (op.type === 'delete') op.old.forEach((line) => rows.push({ kind: 'ignored', oldNo: oldNo++, oldText: line }));
        else op.new.forEach((line) => rows.push({ kind: 'ignored', newNo: newNo++, newText: line }));
        continue;
      }
      const dels = [];
      const ins = [];
      while (k < ops.length && ops[k].type !== 'equal' && !ops[k].ignored) {
        if (ops[k].type === 'delete') dels.push(...ops[k].old); else ins.push(...ops[k].new);
        k++;
      }
      k--;
      const n = Math.max(dels.length, ins.length);
      for (let x = 0; x < n; x++) {
        const row = { kind: 'change' };
        if (x < dels.length) { row.oldNo = oldNo++; row.oldText = dels[x]; }
        if (x < ins.length) { row.newNo = newNo++; row.newText = ins[x]; }
        if (row.oldText !== undefined && row.newText !== undefined) row.inline = lineInline(row.oldText, row.newText, opts);
        rows.push(row);
      }
    }
    return rows;
  }

  /** Unified diff text (line based, `context` lines around each change), honouring the ignore options. */
  function unified(oldText, newText, opts = {}, names = ['Original', 'Changed'], context = 3) {
    const res = compare(oldText, newText, { ...opts, mode: 'lines', timeout: opts.timeout ?? 8000 });
    if (!res.ok) return null;
    const entries = [];
    let o = 1;
    let n = 1;
    for (const op of res.ops) {
      if (op.type === 'equal') op.old.forEach((line) => entries.push({ t: ' ', text: line, o: o++, n: n++ }));
      else if (op.ignored) { if (op.type === 'delete') o += op.old.length; else n += op.new.length; }
      else if (op.type === 'delete') op.old.forEach((line) => entries.push({ t: '-', text: line, o: o++ }));
      else op.new.forEach((line) => entries.push({ t: '+', text: line, n: n++ }));
    }
    const changed = entries.map((e, i) => (e.t === ' ' ? -1 : i)).filter((i) => i >= 0);
    if (!changed.length) return '';
    const hunks = [];
    let start = Math.max(0, changed[0] - context);
    let end = Math.min(entries.length, changed[0] + context + 1);
    for (const i of changed.slice(1)) {
      if (i - context <= end) end = Math.min(entries.length, i + context + 1);
      else { hunks.push([start, end]); start = Math.max(0, i - context); end = Math.min(entries.length, i + context + 1); }
    }
    hunks.push([start, end]);
    const lastBefore = (index, key) => { for (let i = index - 1; i >= 0; i--) if (entries[i][key]) return entries[i][key]; return 0; };
    let out = `--- ${names[0]}\n+++ ${names[1]}\n`;
    for (const [s, e] of hunks) {
      const slice = entries.slice(s, e);
      const oldLines = slice.filter((x) => x.t !== '+');
      const newLines = slice.filter((x) => x.t !== '-');
      const oStart = oldLines.length ? oldLines[0].o : lastBefore(s, 'o');
      const nStart = newLines.length ? newLines[0].n : lastBefore(s, 'n');
      out += `@@ -${oStart},${oldLines.length} +${nStart},${newLines.length} @@\n`;
      for (const x of slice) out += `${x.t}${x.text}\n`;
    }
    return out;
  }

  const unitLabel = (mode, count) => UNITS[mode][count === 1 ? 0 : 1];

  globalThis.EGTextDiff = { compare, lineRows, lineInline, unified, tokenize, unitLabel, normalizeNewlines };
})();
