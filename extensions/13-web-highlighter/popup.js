'use strict';
/* Web Highlighter popup: highlights the page selection, shows this page's highlights (restoring them with activeTab),
   lists all pages, exports Markdown/HTML/JSON and manages the settings and automatic restore. */
const $ = (sel) => document.querySelector(sel);
const COLORS = ['yellow', 'green', 'blue', 'pink', 'purple'];
const SWATCH = { yellow: '#ffe94d', green: '#8fd694', blue: '#7cc0f7', pink: '#f7a1c0', purple: '#cfa1e0' };
const NAMES = { yellow: 'Yellow', green: 'Green', blue: 'Blue', pink: 'Pink', purple: 'Purple' };
const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_ga|ref_src)$/i;
const ICON = {
  trash: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  locate: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>',
  note: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.38 3.62a1 1 0 0 1 3 3L7.37 18.64a2 2 0 0 1-.86.5l-2.87.84a.5.5 0 0 1-.62-.62l.84-2.87a2 2 0 0 1 .5-.86z"/></svg>',
};

let tab = null;
let pageKey = '';
let canUse = false;
let pageItems = []; // status().items from the page script
let editing = '';

function normUrl(href) {
  const u = new URL(href);
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
  return u.origin + u.pathname + (u.searchParams.toString() ? `?${u.searchParams}` : '');
}
function svg(markup) { const t = document.createElement('template'); t.innerHTML = markup; return t.content.firstChild; }
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function armed(label, action, text = 'Delete?') {
  const btn = EG.el('button', { type: 'button', class: 'eg-icon-btn delete', title: label, 'aria-label': label }, svg(ICON.trash));
  let timer = 0;
  btn.addEventListener('click', () => {
    if (btn.classList.contains('armed')) { clearTimeout(timer); action(); return; }
    btn.classList.add('armed');
    btn.replaceChildren(text);
    timer = setTimeout(() => { btn.classList.remove('armed'); btn.replaceChildren(svg(ICON.trash)); }, 3000);
  });
  return btn;
}

async function inPage(func, args = []) {
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
  return result;
}

/** Adds the page script once (activeTab); restore() then re-reads and re-anchors the saved highlights. */
async function ensureInjected() {
  if (await inPage(() => !!window.__egHL)) return;
  await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content/highlighter.css'] });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/highlighter.js'] });
}

async function refreshPage() {
  if (!canUse) { pageItems = []; return; }
  try {
    const st = await inPage(() => window.__egHL?.status() || null);
    pageItems = st?.items || [];
  } catch { pageItems = []; }
}

// ------------------------------------------------------------------ storage
async function allPages() {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all).filter(([k, v]) => k.startsWith('hl:') && k !== 'hl:settings' && v?.items?.length)
    .map(([, v]) => v).sort((a, b) => (b.updated || 0) - (a.updated || 0));
}
async function getSettings() {
  const { 'hl:settings': s } = await chrome.storage.local.get('hl:settings');
  return { palette: true, lastColor: 'yellow', ...(s || {}) };
}

// ------------------------------------------------------------------ rendering
function noteEditor(item) {
  const ta = EG.el('textarea', { class: 'eg-textarea note-input', rows: '3', maxlength: '2000', placeholder: 'Write a note…', 'aria-label': 'Note for this highlight' });
  ta.value = item.note || '';
  const save = async () => {
    await inPage((id, note) => window.__egHL.setNote(id, note), [item.id, ta.value]);
    editing = '';
    EG.toast(ta.value.trim() ? 'Note saved' : 'Note removed');
    await refreshPage();
    render();
  };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save(); });
  setTimeout(() => ta.focus(), 0);
  return EG.el('div', { class: 'note-edit' }, ta,
    EG.el('div', { class: 'eg-row note-actions' },
      EG.el('button', { type: 'button', class: 'eg-btn eg-btn-sm', onclick: () => { editing = ''; render(); } }, 'Cancel'),
      EG.el('button', { type: 'button', class: 'eg-btn eg-btn-sm eg-btn-primary save-note', onclick: save }, 'Save note')));
}

function pageItem(item) {
  return EG.el('div', { class: 'eg-list-item hl-item', dataset: { id: item.id } },
    EG.el('div', { class: 'hl-top' },
      EG.el('span', { class: 'swatch', title: NAMES[item.color] || 'Yellow', style: { background: SWATCH[item.color] || SWATCH.yellow } }),
      EG.el('span', { class: 'hl-main' },
        EG.el('span', { class: 'quote' }, item.quote.exact),
        item.note ? EG.el('span', { class: 'note' }, item.note) : null,
        item.found ? null : EG.el('span', { class: 'eg-badge eg-badge-warn', title: 'The text was not found on the page as it is now.' }, 'Not found on this page')),
      EG.el('span', { class: 'item-actions' },
        EG.el('button', { type: 'button', class: 'eg-icon-btn jump', title: 'Show on the page', 'aria-label': 'Show this highlight on the page', disabled: !item.found, onclick: async () => { await inPage((id) => window.__egHL.jump(id), [item.id]); window.close(); } }, svg(ICON.locate)),
        EG.el('button', { type: 'button', class: 'eg-icon-btn edit-note', title: item.note ? 'Edit note' : 'Add note', 'aria-label': item.note ? 'Edit note' : 'Add note', onclick: () => { editing = editing === item.id ? '' : item.id; render(); } }, svg(ICON.note)),
        armed('Delete highlight', async () => {
          await inPage((id) => window.__egHL.remove(id), [item.id]);
          EG.toast('Highlight deleted');
          await refreshPage();
          render();
        }))),
    editing === item.id ? noteEditor(item) : null);
}

async function render() {
  const pages = await allPages();
  const total = pages.reduce((n, p) => n + p.items.length, 0);
  $('#page-count').textContent = pageItems.length ? `(${pageItems.length})` : '';
  $('#all-count').textContent = total ? `(${total})` : '';

  $('#page-list').replaceChildren(...(pageItems.length ? pageItems.map(pageItem)
    : [EG.el('div', { class: 'empty-small' }, canUse ? 'No highlights on this page yet. Select some text and pick a colour.' : 'Open a web page to see its highlights.')]));

  $('#all-info').textContent = `${plural(total, 'highlight')} on ${plural(pages.length, 'page')}`;
  $('#all-list').replaceChildren(...(pages.length ? pages.map((p) => EG.el('div', { class: 'page-group', dataset: { url: p.url } },
    EG.el('div', { class: 'page-head' },
      EG.el('a', { href: p.url, class: 'eg-truncate', title: p.url, onclick: (e) => { e.preventDefault(); chrome.tabs.create({ url: p.url }); } }, p.title || p.url),
      armed(`Delete the highlights on ${p.title || p.url}`, async () => { await chrome.storage.local.remove(`hl:${p.url}`); EG.toast('Highlights deleted'); })),
    EG.el('span', { class: 'page-sub eg-truncate' }, `${EG.hostname(p.url)} · ${plural(p.items.length, 'highlight')}`),
    ...p.items.slice(0, 3).map((i) => EG.el('span', { class: 'mini' },
      EG.el('span', { class: 'swatch', style: { background: SWATCH[i.color] || SWATCH.yellow } }),
      EG.el('span', { class: 'eg-truncate' }, i.quote.exact)))))
    : [EG.el('div', { class: 'empty-small' }, 'No highlights yet.')]));
  for (const id of ['#export-md', '#export-html', '#export-json', '#delete-all']) $(id).disabled = !pages.length;
}

// ------------------------------------------------------------------ export
const stamp = () => new Date().toLocaleString();

async function exportMd() {
  const pages = await allPages();
  const out = ['# Highlights', '', `Exported ${stamp()} with Editgoo Highlighter`];
  for (const p of pages) {
    out.push('', `## [${(p.title || p.url).replace(/[[\]]/g, '')}](${p.url})`, '');
    for (const i of p.items) {
      out.push(`> ${i.quote.exact.replace(/\s*\n\s*/g, ' ')}`, '>', `> — ${NAMES[i.color] || i.color}`);
      if (i.note) out.push('', `**Note:** ${i.note.replace(/\s*\n\s*/g, ' ')}`);
      out.push('');
    }
  }
  EG.download(`highlights-${EG.today()}.md`, `${out.join('\n').trim()}\n`, 'text/markdown;charset=utf-8');
}

async function exportJson() {
  const pages = await allPages();
  EG.download(`highlights-${EG.today()}.json`, JSON.stringify({ app: 'Editgoo Highlighter', exported: new Date().toISOString(), pages }, null, 2), 'application/json');
}

async function exportHtml() {
  const pages = await allPages();
  const e = EG.escape;
  const body = pages.map((p) => `<section>\n<h2><a href="${e(p.url)}">${e(p.title || p.url)}</a></h2>\n<p class="url">${e(p.url)}</p>\n${p.items.map((i) => `<blockquote><mark style="background:${SWATCH[i.color] || SWATCH.yellow}">${e(i.quote.exact)}</mark>${i.note ? `\n<p class="note"><b>Note:</b> ${e(i.note)}</p>` : ''}</blockquote>`).join('\n')}\n</section>`).join('\n');
  const html = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Highlights</title>\n<style>body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#1f2937}h2{font-size:18px;margin:28px 0 2px}.url{color:#6b7280;font-size:12px;margin:0 0 10px;word-break:break-all}blockquote{margin:0 0 12px;padding:6px 12px;border-left:3px solid #e5e7eb}mark{color:inherit;padding:1px 2px;border-radius:2px}.note{margin:4px 0 0;font-size:14px;color:#374151}</style>\n</head>\n<body>\n<h1>Highlights</h1>\n<p>Exported ${e(stamp())} with Editgoo Highlighter</p>\n${body}\n</body>\n</html>\n`;
  EG.download(`highlights-${EG.today()}.html`, html, 'text/html;charset=utf-8');
}

// ------------------------------------------------------------------ highlight from the popup
async function highlight(color) {
  if (!canUse) return;
  try {
    await ensureInjected();
    const res = await inPage((c) => window.__egHL.highlightSelection(c), [color]);
    if (res?.ok) EG.toast(`Highlighted in ${NAMES[color].toLowerCase()}`);
    else if (res?.error === 'too-long') EG.toast('That selection is too long (10,000 characters at most).', 'error');
    else EG.toast('Select some text on the page first.', 'error');
    await refreshPage();
    render();
  } catch { EG.toast('Could not highlight on this page.', 'error'); }
}

// ------------------------------------------------------------------ settings + automatic restore
async function renderAccess() {
  const web = canUse && /^https?:/i.test(tab?.url || '');
  const all = await SiteAccess.hasAll();
  const site = web ? await SiteAccess.has(tab.url) : false;
  $('#auto-all').checked = all;
  $('#auto-site').checked = site;
  $('#auto-site').disabled = !web || all;
  $('#site-label').textContent = web ? `On ${EG.hostname(tab.url)}` : 'On this site';
  $('#auto-hint').textContent = all ? 'On: highlights come back by themselves on every site.'
    : site ? `On: highlights come back by themselves on ${EG.hostname(tab.url)}.`
      : 'Off: highlights come back when you open this popup on the page.';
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
$('#palette').addEventListener('change', async (e) => {
  const s = await getSettings();
  await chrome.storage.local.set({ 'hl:settings': { ...s, palette: e.target.checked } });
  EG.toast(e.target.checked ? 'Colours appear when you select text' : 'Colours on selection turned off');
});

// ------------------------------------------------------------------ events + init
$('#export-md').addEventListener('click', exportMd);
$('#export-html').addEventListener('click', exportHtml);
$('#export-json').addEventListener('click', exportJson);
(() => {
  const btn = $('#delete-all');
  let timer = 0;
  btn.addEventListener('click', async () => {
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed');
      btn.textContent = 'Click again to delete every highlight';
      timer = setTimeout(() => { btn.classList.remove('armed'); btn.textContent = 'Delete all highlights'; }, 3000);
      return;
    }
    clearTimeout(timer);
    btn.classList.remove('armed');
    btn.textContent = 'Delete all highlights';
    const keys = Object.keys(await chrome.storage.local.get(null)).filter((k) => k.startsWith('hl:') && k !== 'hl:settings');
    await chrome.storage.local.remove(keys);
    EG.toast('All highlights deleted');
  });
})();

const rerender = EG.debounce(async () => { await refreshPage(); render(); }, 120);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && Object.keys(changes).some((k) => k.startsWith('hl:') && k !== 'hl:settings') && !editing) rerender();
});

(async function init() {
  EG.tabs(document.querySelector('.eg-tabs'));
  $('#colors').replaceChildren(...COLORS.map((c) => EG.el('button', {
    type: 'button', class: 'color-btn', dataset: { color: c }, title: `Highlight in ${NAMES[c].toLowerCase()}`, 'aria-label': `Highlight in ${NAMES[c].toLowerCase()}`,
    style: { background: SWATCH[c] }, onclick: () => highlight(c),
  })));
  try {
    const cmd = (await chrome.commands.getAll()).find((c) => c.name === 'highlight-selection');
    if (cmd?.shortcut) $('#shortcut').textContent = cmd.shortcut; else $('#shortcut').textContent = 'a shortcut (set it in chrome://extensions/shortcuts)';
  } catch { /* keep the default text */ }
  $('#palette').checked = (await getSettings()).palette !== false;

  tab = await EG.activeTab();
  canUse = !!tab?.id && EG.canScript(tab.url) && /^https?:/i.test(tab.url);
  if (canUse) {
    pageKey = normUrl(tab.url);
    try {
      await ensureInjected();
      const st = await inPage(() => window.__egHL.restore());
      pageItems = st?.items || [];
    } catch {
      canUse = false;
    }
  }
  if (!canUse) {
    for (const b of document.querySelectorAll('.color-btn')) b.disabled = true;
    $('#page-notice').textContent = 'Highlighting works on normal web pages (http and https). Chrome does not allow extensions on browser pages, the Web Store or other extensions.';
    $('#page-notice').hidden = false;
  }
  await render();
  await renderAccess();
})();
