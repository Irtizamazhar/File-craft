'use strict';
/* SEO Meta Tags Viewer popup: reads the current tab (activeTab) and shows its SEO tags. Nothing leaves the device. */
const S = self.SeoTools;
const state = { data: null, headers: null };
const $ = (sel) => document.querySelector(sel);
const el = EG.el;

const COPY_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
const BADGE = { good: 'eg-badge-ok', self: 'eg-badge-ok', short: 'eg-badge-warn', long: 'eg-badge-warn', other: 'eg-badge-warn', multiple: 'eg-badge-warn', missing: '' };

function showStatus(message, kind = '') {
  const box = $('#status');
  box.className = `eg-notice${kind ? ` eg-notice-${kind}` : ''}`;
  box.replaceChildren(message);
  box.hidden = false;
}

function copyButton(text, what) {
  const btn = el('button', { class: 'eg-icon-btn copy-btn', type: 'button', title: `Copy ${what}`, 'aria-label': `Copy ${what}` });
  btn.innerHTML = COPY_ICON; // static, trusted SVG
  btn.addEventListener('click', async () => {
    const ok = await EG.copy(text);
    EG.toast(ok ? `${what[0].toUpperCase()}${what.slice(1)} copied` : 'Could not copy', ok ? 'ok' : 'error');
  });
  return btn;
}

/** One labelled value. opts: { id, badge: {text, kind}, mono, empty, copy, link } */
function field(label, value, opts = {}) {
  const has = value != null && String(value).trim() !== '';
  const head = el('div', { class: 'field-head' }, el('span', { class: 'field-label' }, label));
  if (opts.badge) head.append(el('span', { class: `eg-badge ${opts.badge.kind ?? ''}`, dataset: { role: 'badge' } }, opts.badge.text));
  if (opts.copy && has) head.append(copyButton(String(value), label.toLowerCase()));
  let body;
  if (!has) body = el('div', { class: 'field-value empty' }, opts.empty || 'Not set');
  else if (opts.link && /^https?:/i.test(value)) body = el('a', { class: 'field-value mono', href: value, target: '_blank', rel: 'noopener noreferrer' }, value);
  else body = el('div', { class: `field-value${opts.mono ? ' mono' : ''}` }, String(value));
  return el('div', { class: 'field', id: opts.id }, head, body);
}

function lengthBadge(check) {
  return { text: check.status === 'missing' ? 'Missing' : check.label, kind: BADGE[check.status] };
}

function robotsBadge(value) {
  if (!value) return { text: 'Indexable', kind: 'eg-badge-ok' };
  const f = S.robotsFlags(value);
  if (f.noindex) return { text: f.nofollow ? 'noindex, nofollow' : 'noindex', kind: '' };
  if (f.nofollow) return { text: 'nofollow', kind: 'eg-badge-warn' };
  return { text: 'Indexable', kind: 'eg-badge-ok' };
}

function headerField() {
  const h = state.headers;
  if (!h) return field('X-Robots-Tag header', 'Checking…', { id: 'xrobots' });
  if (!h.available) return field('X-Robots-Tag header', 'Not available for this page', { id: 'xrobots', badge: { text: 'not checked', kind: 'eg-badge-muted' } });
  return field('X-Robots-Tag header', h.xRobotsTag, { id: 'xrobots', empty: 'Not set', badge: h.xRobotsTag ? robotsBadge(h.xRobotsTag) : undefined });
}

function linkHeaderCanonical(link) {
  const m = String(link || '').match(/<([^>]+)>\s*;[^,]*rel="?canonical"?/i);
  return m ? m[1] : '';
}

function renderOverview(d) {
  const title = S.lengthCheck(d.title, 'title');
  const desc = S.lengthCheck(d.description, 'description');
  const canon = S.canonicalStatus(d.canonicals, d.url);
  const nodes = [
    field('Title', d.title, { badge: lengthBadge(title), copy: true, empty: 'Missing' }),
    d.titleCount > 1 ? el('div', { class: 'eg-notice eg-notice-warn' }, `This page has ${d.titleCount} <title> tags; search engines use one.`) : null,
    field('Meta description', d.description, { badge: lengthBadge(desc), copy: true, empty: 'Missing' }),
    d.descriptionCount > 1 ? el('div', { class: 'eg-notice eg-notice-warn' }, `This page has ${d.descriptionCount} meta description tags.`) : null,
    field('Canonical URL', d.canonical, { badge: { text: canon.label, kind: BADGE[canon.status] }, link: true, empty: 'Missing' }),
    field('URL', d.url, { mono: true }),
    field('Robots meta', d.robots, { badge: robotsBadge(d.robots), empty: 'Not set (search engines default to index, follow)' }),
    ...(d.botMetas || []).map((b) => field(`${b.name} meta`, b.content, { badge: robotsBadge(b.content) })),
    headerField(),
  ];
  const canonHeader = state.headers && linkHeaderCanonical(state.headers.link);
  if (canonHeader) nodes.push(field('Canonical (HTTP Link header)', canonHeader, { link: true }));
  nodes.push(el('div', { class: 'mini-grid' },
    field('Language', d.lang, { empty: 'Not set' }),
    field('Charset', d.charset),
    field('Viewport', d.viewport, { empty: 'Not set' })));
  const hreflang = d.hreflang || [];
  nodes.push(el('div', { class: 'field' },
    el('div', { class: 'field-head' }, el('span', { class: 'field-label' }, 'Hreflang'), el('span', { class: 'eg-badge eg-badge-muted' }, String(hreflang.length))),
    hreflang.length
      ? el('div', { class: 'kv-table', id: 'hreflang' }, hreflang.map((h) => el('div', { class: 'kv-row' }, el('span', { class: 'k' }, h.lang), el('span', { class: 'v mono' }, h.href))))
      : el('div', { class: 'field-value empty' }, 'No hreflang links')));
  nodes.push(el('div', { class: 'eg-grid-3 stats' },
    el('div', { class: 'eg-stat', id: 'stat-words' }, el('b', {}, d.wordCount.toLocaleString('en-US')), el('span', {}, 'words')),
    el('div', { class: 'eg-stat', id: 'stat-images' }, el('b', {}, String(d.images.total)), el('span', {}, 'images')),
    el('div', { class: 'eg-stat', id: 'stat-alt' }, el('b', {}, String(d.images.missingAlt)), el('span', {}, 'without alt'))));
  if (d.images.emptyAlt) nodes.push(el('p', { class: 'eg-small eg-muted' }, `${d.images.emptyAlt} image(s) have an empty alt (fine for decorative images).`));
  $('#panel-overview').replaceChildren(...nodes.filter(Boolean));
}

function renderHeadings(d) {
  const report = S.headingReport(d.headings);
  const chips = el('div', { class: 'eg-row-wrap chips', id: 'heading-counts' },
    [1, 2, 3, 4, 5, 6].map((n) => el('span', { class: `eg-badge ${report.counts[n] ? '' : 'eg-badge-muted'}`, dataset: { level: n } }, `H${n} ${report.counts[n]}`)));
  const notice = report.warnings.length
    ? el('div', { class: 'eg-notice eg-notice-warn', id: 'heading-warnings' }, el('ul', { class: 'warn-list' }, report.warnings.map((w) => el('li', {}, w))))
    : el('div', { class: 'eg-notice eg-notice-ok', id: 'heading-warnings' }, report.total ? 'Heading structure looks fine.' : 'No headings found.');
  const outline = report.items.length
    ? el('div', { class: 'eg-list outline', id: 'outline' }, report.items.map((h) => el('div', {
      class: `eg-list-item heading-row${h.hidden ? ' is-hidden' : ''}`,
      style: { paddingLeft: `${8 + (h.level - 1) * 14}px` },
      dataset: { level: h.level },
    },
    el('span', { class: `level level-${h.level}` }, `H${h.level}`),
    el('span', { class: 'heading-text' }, h.text || '(empty)'),
    h.skippedFrom ? el('span', { class: 'eg-badge eg-badge-warn', title: `Comes after an H${h.skippedFrom}` }, 'skipped level') : null,
    h.hidden ? el('span', { class: 'eg-badge eg-badge-muted' }, 'hidden') : null)))
    : null;
  $('#panel-headings').replaceChildren(chips, notice, ...(outline ? [outline] : []));
}

function tagTable(id, tags) {
  if (!tags.length) return el('div', { class: 'eg-empty', id }, 'No tags found');
  return el('div', { class: 'kv-table', id }, tags.map((t) => el('div', { class: 'kv-row' },
    el('span', { class: 'k' }, t.key),
    /^https?:\/\//i.test(t.value)
      ? el('a', { class: 'v', href: t.value, target: '_blank', rel: 'noopener noreferrer' }, t.value)
      : el('span', { class: 'v' }, t.value || '(empty)'))));
}

function imagePreview(url, label) {
  if (!/^https?:\/\//i.test(url || '')) return null;
  const img = el('img', { src: url, alt: label, referrerpolicy: 'no-referrer', loading: 'lazy' });
  const wrap = el('div', { class: 'preview' }, img);
  img.addEventListener('error', () => wrap.replaceChildren(el('span', { class: 'eg-small eg-muted' }, 'The image could not be loaded.')));
  return wrap;
}

function renderSocial(d) {
  const og = d.og || [];
  const tw = d.twitter || [];
  const missing = S.socialMissing(og, tw);
  const ogImage = S.firstValue(og, 'og:image');
  const twImage = S.firstValue(tw, 'twitter:image') || S.firstValue(tw, 'twitter:image:src');
  $('#panel-social').replaceChildren(...[
    missing.length ? el('div', { class: 'eg-notice eg-notice-warn', id: 'social-missing' }, `Missing: ${missing.join(', ')}`) : null,
    el('h2', { class: 'eg-section-title' }, `Open Graph (${og.length})`),
    imagePreview(ogImage, 'Open Graph image'),
    tagTable('og-table', og),
    el('h2', { class: 'eg-section-title' }, `Twitter / X (${tw.length})`),
    twImage && twImage !== ogImage ? imagePreview(twImage, 'Twitter image') : null,
    tagTable('twitter-table', tw),
  ].filter(Boolean));
}

function renderSchema(d) {
  const blocks = d.jsonld || [];
  const invalid = blocks.filter((b) => !b.ok).length;
  const nodes = [el('p', { class: 'eg-small eg-muted', id: 'schema-summary' },
    `${blocks.length} JSON-LD block${blocks.length === 1 ? '' : 's'}${invalid ? ` · ${invalid} invalid` : ''}`)];
  blocks.forEach((block, i) => {
    if (!block.ok) {
      nodes.push(el('div', { class: 'schema-block invalid' },
        el('div', { class: 'field-head' }, el('span', { class: 'field-label' }, `JSON-LD ${i + 1}`), el('span', { class: 'eg-badge' }, 'Invalid JSON')),
        el('div', { class: 'eg-notice eg-notice-error' }, block.error),
        el('pre', { class: 'json' }, block.raw)));
      return;
    }
    const types = S.schemaTypes(block.data);
    nodes.push(el('div', { class: 'schema-block', dataset: { types: types.top.join(',') } },
      el('div', { class: 'field-head' }, el('span', { class: 'field-label' }, `JSON-LD ${i + 1}`),
        ...(types.top.length ? types.top : ['no @type']).map((t) => el('span', { class: 'eg-badge eg-badge-ok type-badge' }, t))),
      types.nested.length ? el('p', { class: 'eg-small eg-muted' }, `Also contains: ${types.nested.join(', ')}`) : null,
      el('pre', { class: 'json eg-scroll' }, JSON.stringify(block.data, null, 2))));
  });
  if (!blocks.length) nodes.push(el('div', { class: 'eg-empty' }, 'No JSON-LD structured data on this page.'));
  const micro = S.microdataSummary(d.microdata);
  nodes.push(el('h2', { class: 'eg-section-title' }, 'Microdata'));
  nodes.push(micro.length
    ? el('div', { class: 'kv-table', id: 'microdata' }, micro.map((m) => el('div', { class: 'kv-row' }, el('span', { class: 'k' }, m.type), el('span', { class: 'v' }, `${m.count} item${m.count === 1 ? '' : 's'}`))))
    : el('div', { class: 'eg-empty' }, 'No microdata (itemscope/itemtype) on this page.'));
  $('#panel-schema').replaceChildren(...nodes.filter(Boolean));
}

function renderAll() {
  const d = state.data;
  $('#status').hidden = true;
  $('#results').hidden = false;
  renderOverview(d);
  renderHeadings(d);
  renderSocial(d);
  renderSchema(d);
}

/* Injected into the page (isolated world): a fresh request for the page itself, without cookies, like a crawler,
   to read the X-Robots-Tag and Link response headers. Self-contained because it is serialized. */
async function readPageHeaders(url) {
  const target = String(url).split('#')[0];
  const opts = (method) => ({ method, credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(8000) });
  try {
    let res = await fetch(target, opts('HEAD'));
    if (res.status === 405 || res.status === 501) {
      res = await fetch(target, opts('GET'));
      try { await res.body.cancel(); } catch (e) { /* already closed */ }
    }
    return { available: true, status: res.status, xRobotsTag: res.headers.get('x-robots-tag'), link: res.headers.get('link'), redirected: res.redirected, finalUrl: res.url };
  } catch (err) {
    return { available: false, error: String(err && err.message || err) };
  }
}

async function load() {
  const tab = await EG.activeTab();
  if (!tab || !EG.canScript(tab.url)) {
    $('#results').hidden = true;
    showStatus('Chrome does not allow extensions on this page (for example chrome:// pages, the Chrome Web Store or other extensions). Open a normal website and try again.', 'warn');
    return;
  }
  showStatus('Reading the page…');
  try {
    const [first] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/collect-seo.js'] });
    if (!first || !first.result) throw new Error('the page did not answer (it may still be loading)');
    state.data = first.result;
    state.headers = null;
    renderAll();
  } catch (err) {
    const text = String(err && err.message || err);
    showStatus(/^file:/i.test(tab.url) && /access|permission/i.test(text)
      ? 'To read local files, turn on "Allow access to file URLs" for this extension in chrome://extensions.'
      : `Could not read this page: ${text}`, 'error');
    return;
  }
  if (!/^https?:/i.test(state.data.url)) {
    state.headers = { available: false, error: 'not a web page' };
  } else {
    try {
      const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPageHeaders, args: [state.data.url] });
      state.headers = (res && res.result) || { available: false };
    } catch (err) {
      state.headers = { available: false, error: String(err && err.message || err) };
    }
  }
  renderOverview(state.data);
}

function fileBase() {
  const host = (EG.hostname(state.data.url) || 'page').replace(/[^a-z0-9.-]+/gi, '-');
  return `seo-${host}-${EG.today()}`;
}

$('#copy-report').addEventListener('click', async () => {
  if (!state.data) return;
  const ok = await EG.copy(S.textReport(state.data, state.headers));
  EG.toast(ok ? 'Report copied' : 'Could not copy', ok ? 'ok' : 'error');
});
$('#export-json').addEventListener('click', () => {
  if (!state.data) return;
  const report = { generatedAt: new Date().toISOString(), page: state.data, headers: state.headers, headings: S.headingReport(state.data.headings).warnings };
  EG.download(`${fileBase()}.json`, JSON.stringify(report, null, 2), 'application/json');
});
$('#export-csv').addEventListener('click', () => {
  if (!state.data) return;
  EG.download(`${fileBase()}.csv`, `﻿${EG.toCsv(S.reportRows(state.data, state.headers))}\r\n`, 'text/csv;charset=utf-8');
});
$('#refresh').addEventListener('click', load);
EG.tabs($('#tabs'), () => { $('#panels').scrollTop = 0; }, $('#panels'));

load();
