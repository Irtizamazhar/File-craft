/* Flashcards core: SM-2 scheduling, CSV import/export, selection splitting, due counts. Pure functions (no DOM,
   no chrome.*), shared by the popup, the study and manage pages, the service worker and the tests. Defines self.FC. */
(() => {
  'use strict';
  const FC = {};
  const MIN = 60000;
  const DAY = 86400000;
  FC.DAY = DAY;
  FC.START_EASE = 2.5;
  FC.MIN_EASE = 1.3;
  FC.AGAIN_DELAY = 10 * MIN;
  FC.NEW_PER_SESSION = 20;
  FC.GRADES = ['again', 'hard', 'good', 'easy'];

  FC.newSrs = (now = Date.now()) => ({ due: now, interval: 0, ease: FC.START_EASE, reps: 0, lapses: 0, last: 0 });
  FC.isNew = (card) => !card.srs || !card.srs.last;
  FC.needsAnswer = (card) => !String(card.back || '').trim();

  /**
   * SM-2 (SuperMemo 2) with four buttons, as used by most flashcard apps:
   * - Again: the card is relearned (repetitions reset, ease -0.20, shown again in 10 minutes).
   * - First successful review: 1 day (Easy: 4 days). Second: 6 days. Then interval x ease.
   * - Hard: interval x 1.2 and ease -0.15. Easy: at least one day more than Good, x1.3, ease +0.15.
   * - Ease never drops below 1.3.
   */
  FC.schedule = (srs, grade, now = Date.now()) => {
    const s = { ...FC.newSrs(now), ...(srs || {}) };
    if (!FC.GRADES.includes(grade)) throw new Error(`Unknown grade ${grade}`);
    if (grade === 'again') {
      return { ...s, lapses: s.lapses + (s.reps > 0 ? 1 : 0), reps: 0, interval: 0, ease: Math.max(FC.MIN_EASE, round2(s.ease - 0.2)), due: now + FC.AGAIN_DELAY, last: now };
    }
    const iv = FC.intervals(s);
    let ease = s.ease;
    if (grade === 'hard') ease = Math.max(FC.MIN_EASE, round2(ease - 0.15));
    if (grade === 'easy') ease = round2(ease + 0.15);
    const interval = iv[grade];
    return { ...s, reps: s.reps + 1, interval, ease, due: now + interval * DAY, last: now };
  };

  const round2 = (n) => Math.round(n * 100) / 100;

  /** Days until the next review for hard/good/easy. */
  FC.intervals = (srs) => {
    const s = { ...FC.newSrs(0), ...(srs || {}) };
    const good = s.reps === 0 ? 1 : s.reps === 1 ? 6 : Math.max(1, Math.round(s.interval * s.ease));
    const hard = s.reps === 0 ? 1 : Math.min(good, Math.max(1, Math.round(s.interval * 1.2)));
    const easy = s.reps === 0 ? 4 : Math.max(good + 1, Math.round(good * 1.3));
    return { hard, good, easy };
  };

  FC.fmtInterval = (days) => {
    if (days < 1) return '10m';
    if (days < 30) return `${days}d`;
    if (days < 365) return `${Math.round(days / 30)}mo`;
    return `${(days / 365).toFixed(1).replace(/\.0$/, '')}y`;
  };

  /** Button labels: { again: '10m', hard: '1d', good: '1d', easy: '4d' }. */
  FC.preview = (srs) => {
    const iv = FC.intervals(srs);
    return { again: '10m', hard: FC.fmtInterval(iv.hard), good: FC.fmtInterval(iv.good), easy: FC.fmtInterval(iv.easy) };
  };

  FC.endOfDay = (now = Date.now()) => { const d = new Date(now); d.setHours(23, 59, 59, 999); return d.getTime(); };

  /** A reviewed card is due when its review date is today or earlier. Cards without an answer are never studied. */
  FC.isDue = (card, now = Date.now()) => !FC.needsAnswer(card) && !FC.isNew(card) && card.srs.due <= FC.endOfDay(now);

  /** { total, new, due, needsAnswer } for a list of cards. */
  FC.counts = (cards, now = Date.now()) => {
    const c = { total: cards.length, new: 0, due: 0, needsAnswer: 0 };
    for (const card of cards) {
      if (FC.needsAnswer(card)) c.needsAnswer++;
      else if (FC.isNew(card)) c.new++;
      else if (FC.isDue(card, now)) c.due++;
    }
    return c;
  };

  /** Study queue: due reviews (most overdue first), then up to `newLimit` new cards (oldest first). */
  FC.buildQueue = (cards, now = Date.now(), newLimit = FC.NEW_PER_SESSION) => {
    const due = cards.filter((c) => FC.isDue(c, now)).sort((a, b) => a.srs.due - b.srs.due);
    const fresh = cards.filter((c) => !FC.needsAnswer(c) && FC.isNew(c)).sort((a, b) => a.created - b.created).slice(0, newLimit);
    return [...due, ...fresh].map((c) => c.id);
  };

  /** "photosynthesis – how plants make food" or "term: definition" -> { front, back }. */
  FC.splitSelection = (text) => {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    let m = t.match(/^(.{1,200}?)\s+[–—-]\s+(.+)$/);
    if (!m) m = t.match(/^([^:]{1,120}):\s+(.+)$/);
    return m ? { front: m[1].trim(), back: m[2].trim() } : { front: t, back: '' };
  };

  FC.normalizeTags = (value) => [...new Set(String(value || '').split(/[\s,;]+/).map((t) => t.replace(/^#+/, '').toLowerCase().trim()).filter(Boolean))].slice(0, 20);

  // ---------------------------------------------------------------- CSV (RFC 4180)
  /** Parses CSV text into rows of strings: quoted fields, "" escapes, commas and line breaks inside quotes. */
  FC.parseCsv = (text) => {
    const s = String(text || '').replace(/^﻿/, '');
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (quoted) {
        if (ch === '"') {
          if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false;
        } else field += ch;
      } else if (ch === '"' && field === '') quoted = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && s[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
  };

  const csvCell = (v) => {
    const text = String(v ?? '');
    return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  FC.toCsv = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

  /** Rows -> cards to import. A header row (front, back, deck, tags in any order) is detected; otherwise that order. */
  FC.rowsToItems = (rows) => {
    if (!rows.length) return { items: [], skipped: 0, hasHeader: false };
    const head = rows[0].map((c) => c.trim().toLowerCase());
    const hasHeader = head.includes('front') || head.includes('question') || head.includes('term');
    const col = { front: 0, back: 1, deck: 2, tags: 3 };
    if (hasHeader) {
      const find = (...names) => head.findIndex((h) => names.includes(h));
      col.front = find('front', 'question', 'term');
      col.back = find('back', 'answer', 'definition');
      col.deck = find('deck');
      col.tags = find('tags', 'tag');
    }
    const items = [];
    let skipped = 0;
    for (const r of rows.slice(hasHeader ? 1 : 0)) {
      const front = (r[col.front] ?? '').trim();
      if (!front) { skipped++; continue; }
      items.push({
        front: front.slice(0, 2000),
        back: col.back >= 0 ? (r[col.back] ?? '').trim().slice(0, 4000) : '',
        deck: col.deck >= 0 ? (r[col.deck] ?? '').trim().slice(0, 60) : '',
        tags: col.tags >= 0 ? FC.normalizeTags(r[col.tags]) : [],
      });
    }
    return { items, skipped, hasHeader };
  };

  /** Cards -> CSV text with a header row (front, back, deck, tags; tags separated by spaces). */
  FC.cardsToCsv = (cards, decks) => {
    const name = new Map(decks.map((d) => [d.id, d.name]));
    return FC.toCsv([['front', 'back', 'deck', 'tags'], ...cards.map((c) => [c.front, c.back, name.get(c.deckId) || '', (c.tags || []).join(' ')])]);
  };

  FC.newId = (prefix = 'c') => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  FC.newCard = ({ front, back = '', deckId, tags = [] }, now = Date.now()) => ({
    id: FC.newId('c'), deckId, front: String(front).trim(), back: String(back).trim(), tags, created: now, updated: now, srs: FC.newSrs(now),
  });

  (typeof self !== 'undefined' ? self : globalThis).FC = FC;
})();
