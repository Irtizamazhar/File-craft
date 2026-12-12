/* Editgoo Ad Blocker – about page: list size, categories and the sites where ads are allowed. */
'use strict';
const $ = (id) => document.getElementById(id);

async function renderList() {
  const rules = await (await fetch(chrome.runtime.getURL('rules/ads.json'))).json();
  $('stat-rules').textContent = String(rules.length);
  const md = await (await fetch(chrome.runtime.getURL('rules/README.md'))).text();
  const cats = [...md.matchAll(/^### (.+) \((\d+)\)$/gm)].map((m) => ({ title: m[1], n: Number(m[2]) }));
  $('stat-cats').textContent = String(cats.length);
  $('cats').replaceChildren(...cats.map((c) => EG.el('span', { class: 'eg-badge eg-badge-muted' }, `${c.title} · ${c.n}`)));
}

async function renderAllowed() {
  const { allowSites = [] } = await chrome.storage.local.get('allowSites');
  $('stat-allowed').textContent = String(allowSites.length);
  $('allowed').replaceChildren(...allowSites.map((site) => {
    const btn = EG.el('button', { class: 'eg-btn eg-btn-sm', type: 'button' }, 'Block ads again');
    btn.addEventListener('click', async () => {
      await chrome.storage.local.set({ allowSites: allowSites.filter((s) => s !== site) });
      EG.toast(`Blocking on ${site}`, 'ok');
      renderAllowed();
    });
    return EG.el('div', { class: 'eg-list-item' }, EG.el('span', { class: 'eg-grow eg-truncate' }, site), btn);
  }));
  $('allowed').hidden = !allowSites.length;
  $('allowed-empty').hidden = !!allowSites.length;
}

renderList();
renderAllowed();
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.allowSites) renderAllowed(); });
