/* Quick Notes core: pure helpers shared by the popup, the service worker and the tests.
   No DOM and no chrome.* calls here. A note is stored as chrome.storage.local["note:<id>"] =
   { id, body, tags: [], pinned, created, updated, source } (times in ms). The title is the first line of the body. */
(() => {
  'use strict';
  const QN = {};

  QN.PREFIX = 'note:';
  QN.key = (id) => QN.PREFIX + id;
  QN.newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  QN.create = (body = '', extra = {}) => {
    const now = Date.now();
    return { id: QN.newId(), body: String(body), tags: [], pinned: false, created: now, updated: now, source: '', ...extra };
  };

  /** First non-empty line without Markdown heading/list markers; "Untitled note" when empty. */
  QN.title = (body) => {
    const line = String(body || '').split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
    const clean = line.replace(/^#{1,6}\s+/, '').replace(/^([-*+]|\d+[.)])\s+/, '').trim();
    return clean ? (clean.length > 80 ? `${clean.slice(0, 79)}…` : clean) : 'Untitled note';
  };

  /** The text after the title line, on one line (for the list preview). */
  QN.snippet = (body, max = 140) => {
    const lines = String(body || '').split(/\r?\n/);
    const first = lines.findIndex((l) => l.trim());
    const rest = first < 0 ? '' : lines.slice(first + 1).join(' ').replace(/\s+/g, ' ').trim();
    return rest.length > max ? `${rest.slice(0, max - 1)}…` : rest;
  };

  QN.isEmpty = (note) => !note || (!String(note.body || '').trim() && !(note.tags || []).length);

  /** Tags are lower-case words without spaces or commas ("Work Stuff" -> "work-stuff"). */
  QN.normalizeTag = (tag) => String(tag || '').trim().replace(/^#+/, '').replace(/[\s,]+/g, '-').replace(/-+/g, '-')
    .replace(/^-|-$/g, '').toLowerCase().slice(0, 40);

  QN.addTag = (tags, tag) => {
    const t = QN.normalizeTag(tag);
    return t && !(tags || []).includes(t) ? [...(tags || []), t] : [...(tags || [])];
  };

  /** Pinned notes first, then the most recently edited. */
  QN.sort = (notes) => [...notes].sort((a, b) => (Number(!!b.pinned) - Number(!!a.pinned)) || (b.updated - a.updated));

  /** Every word of the query must appear in the text or the tags (case-insensitive). "#tag" matches tags. */
  QN.matches = (note, query = '', tag = '') => {
    if (tag && !(note.tags || []).includes(tag)) return false;
    const words = String(query).toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const hay = `${note.body || ''}\n${(note.tags || []).map((t) => `#${t}`).join(' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  };

  /** [{tag, count}] sorted by name. */
  QN.allTags = (notes) => {
    const counts = new Map();
    for (const n of notes) for (const t of n.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
    return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => a.tag.localeCompare(b.tag));
  };

  QN.words = (body) => (String(body || '').match(/\S+/g) || []).length;

  const pad = (n) => String(n).padStart(2, '0');
  /** Local time as "2026-12-11 14:05". */
  QN.stamp = (ts) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  QN.slug = (text) => String(text || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'note';

  QN.fileName = (note, ext) => `${QN.slug(QN.title(note.body))}.${ext}`;

  // ---------------------------------------------------------------- export
  const nl = (s) => String(s || '').replace(/\r\n?/g, '\n');
  const yamlString = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

  /** One note as plain text: the note itself, then a tags line if it has tags. */
  QN.toTxt = (note) => {
    const parts = [nl(note.body).replace(/\s+$/, '')];
    if ((note.tags || []).length) parts.push('', `Tags: ${note.tags.join(', ')}`);
    if (note.source) parts.push(`Source: ${note.source}`);
    return `${parts.join('\n')}\n`;
  };

  QN.allToTxt = (notes) => QN.sort(notes).map((n) => {
    const lines = [nl(n.body).replace(/\s+$/, '')];
    lines.push('');
    if ((n.tags || []).length) lines.push(`Tags: ${n.tags.join(', ')}`);
    if (n.source) lines.push(`Source: ${n.source}`);
    lines.push(`Updated: ${QN.stamp(n.updated)}${n.pinned ? ' (pinned)' : ''}`);
    return lines.join('\n');
  }).join(`\n\n${'-'.repeat(40)}\n\n`) + '\n';

  /** One note as Markdown with a front-matter block (title, tags, dates). */
  QN.toMd = (note) => {
    const fm = ['---', `title: ${yamlString(QN.title(note.body))}`, `tags: [${(note.tags || []).join(', ')}]`,
      `created: ${new Date(note.created).toISOString()}`, `updated: ${new Date(note.updated).toISOString()}`];
    if (note.pinned) fm.push('pinned: true');
    if (note.source) fm.push(`source: ${note.source}`);
    fm.push('---', '');
    return `${fm.join('\n')}\n${nl(note.body).replace(/\s+$/, '')}\n`;
  };

  /** All notes in one Markdown file: a heading per note, a tags line, then the rest of the note. */
  QN.allToMd = (notes, now = Date.now()) => {
    const sorted = QN.sort(notes);
    const out = ['# Quick Notes', '', `Exported ${QN.stamp(now)} · ${sorted.length} note${sorted.length === 1 ? '' : 's'}`];
    for (const n of sorted) {
      const lines = nl(n.body).split('\n');
      const first = lines.findIndex((l) => l.trim());
      const rest = first < 0 ? '' : lines.slice(first + 1).join('\n').replace(/^\s*\n/, '').replace(/\s+$/, '');
      const meta = [`tags: ${(n.tags || []).map((t) => `#${t}`).join(' ') || '(none)'}`, `updated: ${QN.stamp(n.updated)}`];
      if (n.pinned) meta.push('pinned');
      out.push('', '---', '', `## ${QN.title(n.body)}`, '', meta.join(' · '));
      if (n.source) out.push('', `Source: <${n.source}>`);
      if (rest) out.push('', rest);
    }
    return `${out.join('\n')}\n`;
  };

  (typeof self !== 'undefined' ? self : globalThis).QN = QN;
})();
