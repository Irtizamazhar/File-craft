/* SEO Meta Tags Viewer: pure analysis helpers (no DOM, no chrome.* calls) so they can be unit tested.
   Defines self.SeoTools in the popup (classic script). */
(function (root) {
  'use strict';

  // Common guidance ranges (search engines cut by pixel width, so these are approximate).
  const RANGES = { title: [30, 60], description: [70, 160] };

  /** Length check for the title or the meta description. */
  function lengthCheck(text, kind) {
    const [min, max] = RANGES[kind];
    if (text == null || !String(text).trim()) return { length: 0, status: 'missing', label: 'Missing' };
    const length = [...String(text)].length;
    if (length < min) return { length, status: 'short', label: `${length} characters · short (aim for ${min}–${max})` };
    if (length > max) return { length, status: 'long', label: `${length} characters · long (may be cut after ~${max})` };
    return { length, status: 'good', label: `${length} characters · good length` };
  }

  const stripHash = (url) => { try { const u = new URL(url); u.hash = ''; return u.href; } catch { return String(url || ''); } };

  /** Canonical: missing | self | other | multiple. */
  function canonicalStatus(canonicals, pageUrl) {
    const list = (canonicals || []).filter(Boolean);
    if (!list.length) return { status: 'missing', label: 'Missing' };
    if (new Set(list.map(stripHash)).size > 1) return { status: 'multiple', label: `${list.length} different canonical tags` };
    if (stripHash(list[0]) === stripHash(pageUrl)) return { status: 'self', label: 'Self-referencing' };
    return { status: 'other', label: 'Points to another URL' };
  }

  /** noindex / nofollow flags from a robots value (meta or X-Robots-Tag). */
  function robotsFlags(value) {
    const v = String(value || '').toLowerCase();
    return {
      noindex: /\b(noindex|none)\b/.test(v),
      nofollow: /\b(nofollow|none)\b/.test(v),
    };
  }

  /** Heading counts, warnings and an outline with skipped levels marked. */
  function headingReport(headings) {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    const warnings = [];
    const items = [];
    let prev = 0;
    for (const h of headings || []) {
      counts[h.level] += 1;
      const skippedFrom = prev && h.level > prev + 1 ? prev : 0;
      items.push({ ...h, skippedFrom });
      if (skippedFrom) warnings.push(`Skipped level: H${skippedFrom} is followed by H${h.level} ("${h.text.slice(0, 50) || 'empty'}")`);
      if (!h.text) warnings.push(`Empty H${h.level} heading`);
      prev = h.level;
    }
    if (!counts[1]) warnings.unshift('No H1 heading on this page');
    else if (counts[1] > 1) warnings.unshift(`${counts[1]} H1 headings (one main heading is usual)`);
    if (items.length && items[0].level !== 1 && counts[1]) warnings.push(`The first heading is H${items[0].level}, not H1`);
    return { counts, warnings, items, total: items.length };
  }

  const typeList = (t) => (Array.isArray(t) ? t : t ? [t] : []).map(String);

  /** @type values of a JSON-LD block: top-level nodes (incl. @graph) and every nested type. */
  function schemaTypes(data) {
    const top = [];
    const nested = new Set();
    const nodes = Array.isArray(data) ? data : data && Array.isArray(data['@graph']) ? data['@graph'] : [data];
    for (const node of nodes) if (node && typeof node === 'object') top.push(...typeList(node['@type']));
    const walk = (value, depth) => {
      if (!value || typeof value !== 'object' || depth > 40) return;
      if (Array.isArray(value)) { value.forEach((v) => walk(v, depth + 1)); return; }
      if (depth > 0) for (const t of typeList(value['@type'])) nested.add(t);
      for (const [key, v] of Object.entries(value)) if (key !== '@type') walk(v, depth + 1);
    };
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      for (const v of Object.entries(node).filter(([k]) => k !== '@type').map(([, v]) => v)) walk(v, 1);
    }
    for (const t of top) nested.delete(t);
    return { top: [...new Set(top)], nested: [...nested] };
  }

  /** Short type name of a microdata itemtype URL. */
  const itemtypeName = (type) => String(type || '').split(/\s+/).map((t) => t.replace(/\/+$/, '').split(/[/#]/).pop()).join(', ');

  function microdataSummary(list) {
    const counts = new Map();
    for (const m of list || []) {
      if (m.nested) continue;
      const name = itemtypeName(m.type);
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return [...counts.entries()].map(([type, count]) => ({ type, count }));
  }

  const CORE_OG = ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'];
  const CORE_TWITTER = ['twitter:card'];
  function socialMissing(og, twitter) {
    const have = new Set([...(og || []), ...(twitter || [])].map((t) => t.key.toLowerCase()));
    return [...CORE_OG, ...CORE_TWITTER].filter((k) => !have.has(k));
  }

  const firstValue = (list, key) => {
    const found = (list || []).find((t) => t.key.toLowerCase() === key);
    return found ? found.value : '';
  };

  /** Rows for CSV export: [section, name, value]. */
  function reportRows(d, headers) {
    const rows = [['section', 'name', 'value']];
    const add = (section, name, value) => rows.push([section, name, value == null ? '' : String(value)]);
    const t = lengthCheck(d.title, 'title');
    const ds = lengthCheck(d.description, 'description');
    add('Overview', 'URL', d.url);
    add('Overview', 'Title', d.title);
    add('Overview', 'Title length', t.length);
    add('Overview', 'Meta description', d.description);
    add('Overview', 'Meta description length', ds.length);
    add('Overview', 'Canonical', d.canonical);
    add('Overview', 'Canonical status', canonicalStatus(d.canonicals, d.url).label);
    add('Overview', 'Robots meta', d.robots);
    for (const b of d.botMetas || []) add('Overview', `${b.name} meta`, b.content);
    add('Overview', 'X-Robots-Tag header', headers ? (headers.available ? headers.xRobotsTag || 'not set' : 'not available') : 'not checked');
    add('Overview', 'Language', d.lang);
    add('Overview', 'Charset', d.charset);
    add('Overview', 'Viewport', d.viewport);
    for (const h of d.hreflang || []) add('Hreflang', h.lang, h.href);
    add('Content', 'Word count', d.wordCount);
    add('Content', 'Images', d.images.total);
    add('Content', 'Images without alt', d.images.missingAlt);
    add('Content', 'Images with empty alt', d.images.emptyAlt);
    for (const h of d.headings || []) add('Headings', `H${h.level}`, h.text);
    for (const w of headingReport(d.headings).warnings) add('Headings', 'Warning', w);
    for (const tag of d.og || []) add('Open Graph', tag.key, tag.value);
    for (const tag of d.twitter || []) add('Twitter', tag.key, tag.value);
    (d.jsonld || []).forEach((block, i) => {
      if (block.ok) add('Schema', `JSON-LD ${i + 1} @type`, schemaTypes(block.data).top.join(', '));
      else add('Schema', `JSON-LD ${i + 1}`, `Invalid JSON: ${block.error}`);
    });
    for (const m of microdataSummary(d.microdata)) add('Schema', 'Microdata itemtype', `${m.type} (${m.count})`);
    return rows;
  }

  /** Plain-text summary for the clipboard. */
  function textReport(d, headers) {
    const lines = [];
    let section = '';
    for (const [sec, name, value] of reportRows(d, headers).slice(1)) {
      if (sec !== section) { if (lines.length) lines.push(''); lines.push(`== ${sec} ==`); section = sec; }
      lines.push(`${name}: ${value}`);
    }
    return lines.join('\n');
  }

  root.SeoTools = { RANGES, lengthCheck, canonicalStatus, robotsFlags, headingReport, schemaTypes, itemtypeName, microdataSummary, socialMissing, firstValue, reportRows, textReport };
})(typeof self !== 'undefined' ? self : globalThis);
