/* Broken Link Checker: pure helpers (no DOM, no chrome.* calls) so they can be unit tested. Defines self.LinkCheck. */
(function (root) {
  'use strict';

  const withoutHash = (url) => { try { const u = new URL(url); u.hash = ''; return u.href; } catch { return url; } };

  /** Why a link is not checked, or '' when it is checked over HTTP(S). */
  function skipReason(url, raw, pageUrl) {
    let u;
    try { u = new URL(url); } catch { return 'Invalid address'; }
    if (u.protocol === 'mailto:') return 'Email link';
    if (u.protocol === 'tel:' || u.protocol === 'sms:') return 'Phone link';
    if (u.protocol === 'javascript:') return 'Script link';
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return `${u.protocol.replace(':', '')} link`;
    if (String(raw || '').trim().startsWith('#') || (u.hash && withoutHash(url) === withoutHash(pageUrl))) return 'Same-page anchor';
    return '';
  }

  /** Dedupe collected links: one entry per address (without #fragment), with occurrence count and the first text. */
  function prepare(links, pageUrl) {
    const byKey = new Map();
    for (const link of links || []) {
      if (!link || !link.url) continue;
      const skip = skipReason(link.url, link.raw, pageUrl);
      const key = `${link.kind || 'link'}|${skip ? link.url : withoutHash(link.url)}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.text && link.text) existing.text = link.text;
        continue;
      }
      byKey.set(key, {
        id: byKey.size + 1,
        url: link.url,
        checkUrl: skip ? '' : withoutHash(link.url),
        text: String(link.text || ''),
        kind: link.kind === 'image' ? 'image' : 'link',
        count: 1,
        state: skip ? 'skipped' : 'pending',
        status: null,
        note: skip,
        finalUrl: '',
        ms: null,
      });
    }
    return [...byKey.values()];
  }

  /** Result of a readable response: broken (4xx/5xx), redirected (followed to another URL) or ok. */
  function fromResponse(status, redirected, finalUrl, requestedUrl) {
    if (status >= 400) return { state: 'broken', status, note: `HTTP ${status}`, finalUrl: redirected ? finalUrl : '' };
    const moved = redirected && withoutHash(finalUrl) !== withoutHash(requestedUrl);
    if (moved) return { state: 'redirected', status, note: `Redirects to a page with status ${status}`, finalUrl };
    return { state: 'ok', status, note: `HTTP ${status}`, finalUrl: '' };
  }

  const STATES = ['broken', 'redirected', 'ok', 'unknown', 'skipped', 'pending'];
  const LABELS = { broken: 'Broken', redirected: 'Redirected', ok: 'OK', unknown: 'Reachable', skipped: 'Skipped', pending: 'Waiting', checking: 'Checking' };

  function summarize(items) {
    const counts = { all: items.length, broken: 0, redirected: 0, ok: 0, unknown: 0, skipped: 0, pending: 0, checking: 0 };
    for (const i of items) counts[i.state] = (counts[i.state] || 0) + 1;
    counts.checked = counts.all - counts.pending - counts.checking - counts.skipped;
    counts.toCheck = counts.all - counts.skipped;
    return counts;
  }

  function filterItems(items, filter = 'all', query = '') {
    const q = String(query || '').trim().toLowerCase();
    return items.filter((i) => (filter === 'all' || i.state === filter)
      && (!q || i.url.toLowerCase().includes(q) || i.text.toLowerCase().includes(q) || (i.finalUrl || '').toLowerCase().includes(q)));
  }

  function csvRows(items) {
    return [['url', 'text', 'type', 'result', 'status', 'final_url', 'time_ms', 'note', 'occurrences'],
      ...items.map((i) => [i.url, i.text, i.kind, LABELS[i.state] || i.state, i.status ?? '', i.finalUrl || '', i.ms ?? '', i.note || '', i.count])];
  }

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Standalone HTML report (no scripts, no remote resources). */
  function htmlReport(job, items, generatedAt = new Date()) {
    const c = summarize(items);
    const color = { broken: '#c8283c', redirected: '#9a5b00', ok: '#16813b', unknown: '#586074', skipped: '#586074', pending: '#586074' };
    const rows = items.map((i) => `<tr><td style="color:${color[i.state] || '#586074'};font-weight:700">${esc(LABELS[i.state] || i.state)}${i.status ? ` ${esc(i.status)}` : ''}</td><td><a href="${esc(i.url)}">${esc(i.url)}</a>${i.text ? `<br><small>${esc(i.text)}</small>` : ''}</td><td>${esc(i.kind)}</td><td>${i.finalUrl ? `<a href="${esc(i.finalUrl)}">${esc(i.finalUrl)}</a>` : ''}</td><td>${esc(i.note)}</td><td>${i.ms ?? ''}</td></tr>`).join('\n');
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Link report – ${esc(job.title || job.pageUrl)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#11182e;margin:24px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e8dfe5;padding:6px 8px;text-align:left;vertical-align:top;word-break:break-word}th{background:#faf7f8}a{color:#d52e43}small{color:#586074}</style></head>
<body><h1>Link report</h1>
<p><b>Page:</b> <a href="${esc(job.pageUrl)}">${esc(job.title || job.pageUrl)}</a><br><b>Checked:</b> ${esc(generatedAt.toISOString())} by Editgoo Broken Link Checker</p>
<p><b>${c.broken}</b> broken · <b>${c.redirected}</b> redirected · <b>${c.ok}</b> OK · <b>${c.unknown}</b> reachable (status hidden) · <b>${c.skipped}</b> skipped · ${c.all} total</p>
<table><thead><tr><th>Result</th><th>Link</th><th>Type</th><th>Final URL</th><th>Note</th><th>ms</th></tr></thead><tbody>
${rows}
</tbody></table></body></html>
`;
  }

  /** Match pattern for the host access of a URL (patterns ignore ports). */
  const originPattern = (url) => { const u = new URL(url); return `${u.protocol}//${u.hostname}/*`; };

  root.LinkCheck = { skipReason, prepare, fromResponse, summarize, filterItems, csvRows, htmlReport, originPattern, withoutHash, STATES, LABELS };
})(typeof self !== 'undefined' ? self : globalThis);
