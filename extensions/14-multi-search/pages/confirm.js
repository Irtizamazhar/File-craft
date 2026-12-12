'use strict';
/* Shown when a right-click or address-bar search would open more tabs than the user's limit. */
const params = new URLSearchParams(location.search);
const query = (params.get('q') || '').trim();
const ids = (params.get('ids') || '').split(',').filter(Boolean);

async function closeThisTab() {
  const tab = await chrome.tabs.getCurrent();
  if (tab?.id !== undefined) chrome.tabs.remove(tab.id);
  else window.close();
}

(async function init() {
  const state = await MS.load();
  const engines = ids.map((id) => state.engines.find((e) => e.id === id)).filter(Boolean);
  const n = engines.length;
  document.getElementById('title').textContent = `Open ${n} tab${n === 1 ? '' : 's'}?`;
  const intro = document.getElementById('intro');
  intro.replaceChildren('You searched for ', EG.el('b', {}, `“${query}”`), ` on ${n} site${n === 1 ? '' : 's'}:`);
  document.getElementById('sites').replaceChildren(...engines.map((e) => EG.el('li', { title: e.url }, e.name)));
  const open = document.getElementById('open');
  open.textContent = `Open ${n} tab${n === 1 ? '' : 's'}`;
  open.disabled = !n || !query;
  open.focus();
  open.addEventListener('click', async () => {
    open.disabled = true;
    const result = await chrome.runtime.sendMessage({ type: 'ms-open', query, ids: engines.map((e) => e.id), confirmed: true, closeSender: true });
    if (!result?.opened) { open.disabled = false; EG.toast('Could not open the results.', 'error'); }
  });
  document.getElementById('cancel').addEventListener('click', closeThisTab);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeThisTab(); });
})();
