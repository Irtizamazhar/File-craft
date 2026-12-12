'use strict';
/* Sticky Notes popup: shows the notes of the current page (injecting the page script with activeTab), adds notes,
   lists all notes, exports them, and turns "show automatically" on/off per site or for all sites. */
const $ = (sel) => document.querySelector(sel);
const COLORS = { yellow: '#fff3a6', pink: '#ffd7e1', green: '#d3f4cf', blue: '#d5e9ff', purple: '#e8dcff' };
const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_ga|ref_src)$/i;
const TRASH = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
const LOCATE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>';

let tab = null;
let pageKey = '';
let canUse = false;

/** Same address rule as the page script: no #fragment, no tracking parameters. */
function normUrl(href) {
  const u = new URL(href);
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
  return u.origin + u.pathname + (u.searchParams.toString() ? `?${u.searchParams}` : '');
}
function svg(markup) { const t = document.createElement('template'); t.innerHTML = markup; return t.content.firstChild; }
const firstLine = (text) => (String(text || '').split('\n').find((l) => l.trim()) || '(empty note)').trim();
const fmt = (ts) => new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function armed(label, action) {
  const btn = EG.el('button', { type: 'button', class: 'eg-icon-btn delete', title: label, 'aria-label': label }, svg(TRASH));
  let timer = 0;
  btn.addEventListener('click', () => {
    if (btn.classList.contains('armed')) { clearTimeout(timer); action(); return; }
    btn.classList.add('armed');
    btn.replaceChildren('Delete?');
    timer = setTimeout(() => { btn.classList.remove('armed'); btn.replaceChildren(svg(TRASH)); }, 3000);
  });
  return btn;
}

async function inPage(func, args = []) {
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
  return result;
}

// ------------------------------------------------------------------ lists
async function allPages() {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all).filter(([k, v]) => k.startsWith('sn:') && v?.notes?.length).map(([, v]) => v).sort((a, b) => b.updated - a.updated);
}

async function removeNote(key, id) {
  const data = await chrome.storage.local.get(`sn:${key}`);
  const record = data[`sn:${key}`];
  if (!record) return;
  record.notes = record.notes.filter((n) => n.id !== id);
  record.updated = Date.now();
  if (record.notes.length) await chrome.storage.local.set({ [`sn:${key}`]: record });
  else await chrome.storage.local.remove(`sn:${key}`);
  EG.toast('Note deleted');
}

async function render() {
  const pages = await allPages();
  const here = pages.find((p) => p.url === pageKey);
  const notes = here?.notes || [];
  $('#page-count').textContent = notes.length ? `(${notes.length})` : '';
  const total = pages.reduce((n, p) => n + p.notes.length, 0);
  $('#all-count').textContent = total ? `(${total})` : '';

  $('#page-notes').replaceChildren(...(notes.length ? notes.map((n) => EG.el('div', { class: 'eg-list-item page-note', dataset: { id: n.id } },
    EG.el('span', { class: 'swatch', style: { background: COLORS[n.color] || COLORS.yellow } }),
    EG.el('span', { class: 'note-main' }, EG.el('span', { class: 'note-text eg-truncate' }, firstLine(n.text)), EG.el('span', { class: 'note-time' }, `${fmt(n.updated)}${n.minimized ? ' · minimised' : ''}`)),
    EG.el('span', { class: 'item-actions' },
      EG.el('button', { type: 'button', class: 'eg-icon-btn show', title: 'Show on the page', 'aria-label': 'Show this note on the page', disabled: !canUse, onclick: async () => { await inPage((id) => window.__egSticky?.focus(id), [n.id]); window.close(); } }, svg(LOCATE)),
      armed('Delete note', () => removeNote(pageKey, n.id)))))
    : [EG.el('div', { class: 'empty-small' }, canUse ? 'No notes on this page yet.' : 'Open a web page to see its notes.')]));

  $('#all-info').textContent = `${total} note${total === 1 ? '' : 's'} on ${pages.length} page${pages.length === 1 ? '' : 's'}`;
  $('#all-notes').replaceChildren(...(pages.length ? pages.map((p) => EG.el('div', { class: 'page-group', dataset: { url: p.url } },
    EG.el('div', { class: 'page-head' },
      EG.el('a', { href: p.url, class: 'eg-truncate', title: p.url, onclick: (e) => { e.preventDefault(); chrome.tabs.create({ url: p.url }); } }, p.title || p.url),
      armed(`Delete all notes on ${p.title || p.url}`, async () => { await chrome.storage.local.remove(`sn:${p.url}`); EG.toast('Notes deleted'); })),
    EG.el('span', { class: 'page-sub eg-truncate' }, `${EG.hostname(p.url)} · ${p.notes.length} note${p.notes.length === 1 ? '' : 's'}`),
    ...p.notes.slice(0, 3).map((n) => EG.el('span', { class: 'mini' }, EG.el('span', { class: 'swatch', style: { background: COLORS[n.color] || COLORS.yellow } }), EG.el('span', { class: 'eg-truncate' }, firstLine(n.text))))))
    : [EG.el('div', { class: 'empty-small' }, 'No notes yet.')]));
  $('#export-json').disabled = !pages.length;
  $('#export-md').disabled = !pages.length;
}

// ------------------------------------------------------------------ export
async function exportJson() {
  const pages = await allPages();
  EG.download(`sticky-notes-${EG.today()}.json`, JSON.stringify({ app: 'Editgoo Sticky Notes', exported: new Date().toISOString(), pages }, null, 2), 'application/json');
}

async function exportMd() {
  const pages = await allPages();
  const out = ['# Sticky notes', '', `Exported ${new Date().toLocaleString()}`];
  for (const p of pages) {
    out.push('', `## [${(p.title || p.url).replace(/[[\]]/g, '')}](${p.url})`, '');
    for (const n of p.notes) {
      const lines = String(n.text || '').trim().split('\n');
      out.push(`- **${n.color}** · ${fmt(n.updated)}${lines[0] ? ` — ${lines[0]}` : ''}`);
      for (const line of lines.slice(1)) out.push(`  ${line}`);
    }
  }
  EG.download(`sticky-notes-${EG.today()}.md`, `${out.join('\n')}\n`, 'text/markdown;charset=utf-8');
}

// ------------------------------------------------------------------ automatic display
async function renderAccess() {
  const web = canUse && /^https?:/i.test(tab?.url || '');
  const all = await SiteAccess.hasAll();
  const site = web ? await SiteAccess.has(tab.url) : false;
  $('#auto-all').checked = all;
  $('#auto-site').checked = site;
  $('#auto-site').disabled = !web || all;
  $('#site-label').textContent = web ? `On ${EG.hostname(tab.url)}` : 'On this site';
  $('#auto-hint').textContent = all ? 'On: notes appear by themselves on every site.'
    : site ? `On: notes appear by themselves on ${EG.hostname(tab.url)}.`
      : 'Off: notes appear when you click the Editgoo icon on the page.';
}

$('#auto-site').addEventListener('change', async (e) => {
  const url = tab?.url;
  if (!url) return;
  if (e.target.checked) {
    const ok = await SiteAccess.request(url); // first await: Chrome needs the click for the prompt
    if (!ok) EG.toast('Permission not granted.', 'error');
  } else await SiteAccess.revoke(url);
  renderAccess();
});
$('#auto-all').addEventListener('change', async (e) => {
  if (e.target.checked) {
    const ok = await SiteAccess.requestAll();
    if (!ok) EG.toast('Permission not granted.', 'error');
  } else await SiteAccess.revokeAll();
  renderAccess();
});

// ------------------------------------------------------------------ events + init
$('#add-note').addEventListener('click', async () => {
  try {
    await inPage(() => window.__egSticky.add());
    window.close();
  } catch { EG.toast('Could not add a note on this page.', 'error'); }
});
$('#export-json').addEventListener('click', exportJson);
$('#export-md').addEventListener('click', exportMd);
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && Object.keys(changes).some((k) => k.startsWith('sn:'))) render(); });

(async function init() {
  EG.tabs(document.querySelector('.eg-tabs'));
  tab = await EG.activeTab();
  canUse = !!tab?.id && EG.canScript(tab.url) && /^https?:/i.test(tab.url);
  if (canUse) {
    pageKey = normUrl(tab.url);
    try {
      // Shows the saved notes of this page (if the page script is already there, it just refreshes).
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/notes.js'] });
    } catch {
      canUse = false;
    }
  }
  if (!canUse) {
    $('#add-note').disabled = true;
    $('#page-notice').textContent = 'Sticky notes work on normal web pages (http and https). Chrome does not allow extensions on browser pages, the Web Store or other extensions.';
    $('#page-notice').hidden = false;
  }
  await render();
  await renderAccess();
})();
