'use strict';
// Editgoo Split Screen – popup: pick the tab for the right side, width ratio, swap and restore.
const { $, el } = EG;

let current = null;
let tabs = [];
let split = null;

async function send(type, extra = {}) {
  const res = await chrome.runtime.sendMessage({ type, ...extra });
  if (!res?.ok) throw new Error(res?.error || 'The action failed.');
  return res.result;
}

const ratio = () => Number($('#ratio').value) / 100;
function showRatio() {
  const left = Number($('#ratio').value);
  $('#ratio-label').textContent = `${left}% / ${100 - left}%`;
}

function favicon(tab) {
  const url = tab.favIconUrl || '';
  const fallback = el('span', { class: 'fav fav-letter', 'aria-hidden': 'true' }, ((EG.hostname(tab.url) || tab.url || '•').replace(/^www\./, '')[0] || '•').toUpperCase());
  if (!/^(https?:|data:image\/)/i.test(url)) return fallback;
  const img = el('img', { class: 'fav', src: url, alt: '', width: 16, height: 16 });
  img.addEventListener('error', () => img.replaceWith(fallback), { once: true });
  return img;
}

function renderTabs() {
  const words = $('#search').value.toLowerCase().split(/\s+/).filter(Boolean);
  const list = $('#tab-list');
  list.replaceChildren();
  const shown = tabs.filter((t) => t.id !== current?.id && words.every((w) => `${t.title} ${t.url}`.toLowerCase().includes(w)));
  for (const tab of shown) {
    const row = el('button', { type: 'button', class: 'eg-list-item tab-row', dataset: { tabId: tab.id }, title: `Show on the right\n${tab.url}` },
      favicon(tab),
      el('span', { class: 'tab-text' }, el('span', { class: 'tab-title eg-truncate' }, tab.title || tab.url), el('span', { class: 'tab-host eg-truncate' }, EG.hostname(tab.url) || tab.url)));
    row.addEventListener('click', () => doSplit({ rightTabId: tab.id }));
    list.append(row);
  }
  if (!shown.length) list.append(el('div', { class: 'eg-empty' }, words.length ? 'No tab matches.' : 'No other tabs open. Type an address below or open a new tab.'));
}

async function doSplit(target) {
  if (!current) return;
  try {
    // The windows move and take the focus, which usually closes this popup: the service worker does the work.
    // The usable area of the screen this window is on (without the taskbar).
    const area = { left: screen.availLeft ?? 0, top: screen.availTop ?? 0, width: screen.availWidth, height: screen.availHeight };
    split = await send('split', { leftTabId: current.id, ratio: ratio(), area, ...target });
    await render();
  } catch (err) {
    EG.toast(err.message, 'error');
  }
}

$('#search').addEventListener('input', renderTabs);
$('#url-form').addEventListener('submit', (e) => {
  e.preventDefault();
  let url = $('#url').value.trim();
  if (!url) { $('#url').focus(); return; }
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) throw new Error();
  } catch {
    EG.toast('Enter a web address such as example.com', 'error');
    return;
  }
  doSplit({ url });
});
$('#new-tab').addEventListener('click', () => doSplit({ url: '' }));

$('#ratio').addEventListener('input', () => {
  showRatio();
  if (split) applyRatio();
});
const applyRatio = EG.debounce(() => send('ratio', { ratio: ratio() }).then((s) => { split = s; }).catch((err) => EG.toast(err.message, 'error')), 120);

$('#swap').addEventListener('click', async () => {
  try {
    split = await send('swap');
    $('#ratio').value = String(Math.round(split.ratio * 100));
    showRatio();
    await render();
  } catch (err) { EG.toast(err.message, 'error'); }
});
$('#restore').addEventListener('click', async () => {
  try {
    await send('restore');
    split = null;
    EG.toast('Windows restored', 'ok');
    await render();
  } catch (err) { EG.toast(err.message, 'error'); }
});

async function titleOf(tabId) {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  return tab ? (tab.title || tab.url) : 'Closed tab';
}

async function render() {
  const on = !!split;
  $('#active').hidden = !on;
  $('#active-actions').hidden = !on;
  $('#setup').hidden = on;
  if (on) {
    const leftTitle = await titleOf(split.leftTabId);
    const rightTitle = await titleOf(split.right.tabId);
    $('#active-left').textContent = split.swapped ? rightTitle : leftTitle;
    $('#active-right').textContent = split.swapped ? leftTitle : rightTitle;
    $('#ratio').value = String(Math.round(split.ratio * 100));
  } else {
    $('#left-title').textContent = current ? (current.title || current.url) : 'No tab';
    tabs = (await chrome.tabs.query({})).filter((t) => t.url && !t.incognito === !current?.incognito);
    renderTabs();
  }
  showRatio();
}

(async () => {
  current = await EG.activeTab();
  split = await send('state').catch(() => null);
  await render();
  if (!split) $('#search').focus();
})();
