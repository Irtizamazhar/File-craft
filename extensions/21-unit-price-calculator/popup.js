'use strict';
/* Unit Price Calculator popup. Products are kept in chrome.storage.local on this device only. */
const U = self.UnitPrice;
const $ = (sel) => document.querySelector(sel);
const el = EG.el;
const ICONS = {
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>',
  remove: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
};

const state = { items: [], settings: { currency: '', sort: 'best' }, editing: null, found: [], pageUrl: '' };

async function load() {
  const data = await chrome.storage.local.get(['items', 'settings']);
  state.items = Array.isArray(data.items) ? data.items : [];
  state.settings = { ...state.settings, ...(data.settings || {}) };
  $('#sort').value = state.settings.sort;
  render();
}
const save = () => chrome.storage.local.set({ items: state.items, settings: state.settings });

function notice(text, kind = '') {
  const box = $('#notice');
  box.className = `eg-notice${kind ? ` eg-notice-${kind}` : ''}`;
  box.textContent = text;
  box.hidden = !text;
}

// ---------------------------------------------------------------- form
/** Reads the form into {name, price, currency, qty} plus an error message when something is missing. */
function readForm() {
  const name = $('#f-name').value.trim();
  const priceText = $('#f-price').value.trim();
  const parsed = U.parsePrice(priceText);
  const currency = (parsed && parsed.currency) || $('#f-currency').value.trim();
  const qty = U.parseQuantity($('#f-size').value);
  let error = '';
  if (!parsed || !(parsed.amount > 0)) error = priceText ? 'Enter the price as a number, for example 2,450 or 4.99.' : 'Enter the price.';
  else if (!qty) error = $('#f-size').value.trim() ? 'Size not understood. Try "500 g", "1.5 L", "6 x 330 ml" or "12 pack".' : 'Enter the size, for example 500 g or 1.5 L.';
  return { name, price: parsed ? parsed.amount : NaN, currency, qty, error };
}

function updatePreview() {
  const f = readForm();
  const box = $('#f-preview');
  if (f.error) {
    const touched = $('#f-price').value.trim() && $('#f-size').value.trim();
    box.textContent = touched ? f.error : 'Price and size give the price per kg, litre or item.';
    box.className = `preview${touched ? ' bad' : ''}`;
    return;
  }
  const up = U.unitPrice(f.price, f.qty);
  const parts = [`${U.formatMoney(up.main, f.currency)} per ${up.mainLabel}`];
  if (up.small != null) parts.push(`${U.formatMoney(up.small, f.currency)} per ${up.smallLabel}`);
  box.textContent = `${f.qty.label} → ${parts.join(' · ')}`;
  box.className = 'preview good';
}

function openForm(prefill = {}, editingId = null) {
  state.editing = editingId;
  $('#found').hidden = true;
  $('#form').hidden = false;
  $('#form-title').textContent = editingId ? 'Edit product' : 'Add a product';
  $('#f-save').textContent = editingId ? 'Save changes' : 'Add to table';
  $('#f-name').value = prefill.name || '';
  $('#f-price').value = prefill.priceText || (prefill.price > 0 ? String(prefill.price) : '');
  $('#f-currency').value = prefill.currency ?? state.settings.currency ?? '';
  $('#f-size').value = prefill.sizeText || '';
  updatePreview();
  const firstEmpty = ['#f-name', '#f-price', '#f-size'].find((s) => !$(s).value.trim());
  $(firstEmpty || '#f-save').focus();
}

function closeForm() {
  $('#form').hidden = true;
  state.editing = null;
}

async function submitForm(event) {
  event.preventDefault();
  const f = readForm();
  if (f.error) { updatePreview(); $('#f-preview').className = 'preview bad'; $('#f-preview').textContent = f.error; return; }
  const fields = { name: f.name || f.qty.label, price: f.price, currency: f.currency, sizeText: $('#f-size').value.trim(), qty: { dim: f.qty.dim, base: f.qty.base, label: f.qty.label } };
  if (state.editing) {
    state.items = state.items.map((i) => (i.id === state.editing ? { ...i, ...fields } : i));
  } else {
    state.items.push({ id: newId(), ...fields, url: state.pageUrl || '', added: Date.now() });
  }
  if (f.currency) state.settings.currency = f.currency;
  await save();
  EG.toast(state.editing ? 'Product updated' : 'Product added', 'ok');
  closeForm();
  notice('');
  render();
}

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// ---------------------------------------------------------------- add from page
async function addFromPage() {
  notice('');
  const tab = await EG.activeTab();
  if (!tab || !EG.canScript(tab.url)) {
    notice('Chrome does not allow extensions on this page. Open a shop page, or use "Add manually".', 'warn');
    return;
  }
  let result;
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['js/units.js', 'content/extract-product.js'] });
    result = res && res.result;
  } catch (err) {
    notice(`Could not read this page: ${err.message || err}`, 'error');
    return;
  }
  if (!result) { notice('The page did not answer. Wait until it has loaded and try again.', 'warn'); return; }
  state.pageUrl = result.url;
  const single = result.single;
  const strong = single && single.source !== 'visible';
  if (!strong && result.cards.length >= 2) { showFound(result.cards); return; }
  if (single) {
    openForm({ name: single.name, price: single.amount, currency: single.currency, sizeText: single.sizeText || '' });
    if (!single.sizeText) notice('Price found. The size was not in the product name: please type it.', 'warn');
    return;
  }
  openForm({ name: result.pageTitle });
  notice('No price was found on this page. Type the price and size below.', 'warn');
}

function showFound(cards) {
  closeForm();
  state.found = cards;
  $('#found-title').textContent = `${cards.length} products on this page`;
  $('#found-all').checked = true;
  $('#found-list').replaceChildren(...cards.map((c, i) => el('label', { class: 'found-row' },
    el('input', { type: 'checkbox', checked: true, dataset: { index: i } }),
    el('span', { class: 'found-name' }, c.name),
    el('span', { class: 'found-meta' }, `${U.formatMoney(c.amount, c.currency)}${c.sizeText ? ` · ${c.sizeText}` : ' · size?'}`))));
  $('#found').hidden = false;
}

async function addFound() {
  const picked = EG.$$('#found-list input:checked').map((box) => state.found[Number(box.dataset.index)]);
  let added = 0;
  const skipped = [];
  for (const c of picked) {
    const qty = U.parseQuantity(c.sizeText || c.name);
    if (!qty || !(c.amount > 0)) { skipped.push(c.name); continue; }
    state.items.push({ id: newId(), name: c.name, price: c.amount, currency: c.currency, sizeText: qty.label, qty: { dim: qty.dim, base: qty.base, label: qty.label }, url: state.pageUrl, added: Date.now() + added });
    added++;
  }
  const currency = picked.find((c) => c.currency)?.currency;
  if (currency) state.settings.currency = currency;
  await save();
  $('#found').hidden = true;
  render();
  if (skipped.length) notice(`Added ${added}. Skipped ${skipped.length} without a size in the name (add them manually): ${skipped.join(', ')}`, 'warn');
  else EG.toast(`Added ${added} product${added === 1 ? '' : 's'}`, 'ok');
}

// ---------------------------------------------------------------- table
function render() {
  const items = U.sortItems(state.items, state.settings.sort);
  const marks = U.compare(state.items);
  const list = $('#items');
  const nodes = [];
  let lastGroup = '';
  for (const item of items) {
    if (state.settings.sort === 'best') {
      const key = U.groupKey(item);
      if (key !== lastGroup) {
        const per = U.PER[item.qty.dim];
        nodes.push(el('div', { class: 'group-head' }, `${per.name} · price per ${per.mainLabel === 'L' ? 'litre' : per.mainLabel}${item.currency ? ` · ${item.currency}` : ''}`));
        lastGroup = key;
      }
    }
    nodes.push(itemRow(item, marks.get(item.id)));
  }
  list.replaceChildren(...nodes);
  list.hidden = !items.length;
  $('#empty').hidden = !!items.length;
  $('#clear').hidden = !items.length;
  $('#item-count').textContent = items.length ? `(${items.length})` : '';
  $('#sort').disabled = items.length < 2;
}

function iconButton(kind, label, onClick) {
  const b = el('button', { class: `eg-icon-btn ${kind}`, type: 'button', title: label, 'aria-label': label });
  b.innerHTML = ICONS[kind]; // static, trusted SVG
  b.addEventListener('click', onClick);
  return b;
}

function itemRow(item, mark = {}) {
  const up = U.unitPrice(item.price, item.qty);
  const unit = el('div', { class: 'unit' },
    el('div', { class: 'unit-line' },
      el('b', { class: 'unit-main' }, up ? U.formatMoney(up.main, item.currency) : '–'),
      el('span', { class: 'unit-label' }, up ? ` / ${up.mainLabel}` : '')),
    up && up.small != null ? el('small', { class: 'unit-small' }, `${U.formatMoney(up.small, item.currency)} / ${up.smallLabel}`) : null);
  const badge = mark.best
    ? el('span', { class: 'eg-badge eg-badge-ok best-badge' }, 'Best value')
    : mark.pctMore > 0 ? el('span', { class: 'eg-badge eg-badge-muted more-badge' }, `+${mark.pctMore < 10 ? mark.pctMore.toFixed(1) : Math.round(mark.pctMore)}%`) : null;
  const nameNode = /^https?:/i.test(item.url || '')
    ? el('a', { class: 'item-name', href: item.url, target: '_blank', rel: 'noopener noreferrer', title: item.name }, item.name)
    : el('span', { class: 'item-name', title: item.name }, item.name);
  return el('div', { class: `eg-list-item item${mark.best ? ' is-best' : ''}`, dataset: { id: item.id } },
    el('div', { class: 'item-main' },
      nameNode,
      el('span', { class: 'item-sub' }, `${U.formatMoney(item.price, item.currency)} · ${item.qty.label}`),
      badge),
    unit,
    el('div', { class: 'item-actions' },
      iconButton('edit', `Edit ${item.name}`, () => openForm({ name: item.name, priceText: String(item.price), currency: item.currency, sizeText: item.sizeText || item.qty.label }, item.id)),
      iconButton('remove', `Remove ${item.name}`, async () => {
        state.items = state.items.filter((i) => i.id !== item.id);
        await save();
        render();
      })));
}

// ---------------------------------------------------------------- events
$('#add-page').addEventListener('click', addFromPage);
$('#add-manual').addEventListener('click', () => { notice(''); state.pageUrl = ''; openForm({}); });
$('#form').addEventListener('submit', submitForm);
$('#f-cancel').addEventListener('click', closeForm);
for (const id of ['#f-name', '#f-price', '#f-currency', '#f-size']) $(id).addEventListener('input', updatePreview);
$('#found-add').addEventListener('click', addFound);
$('#found-cancel').addEventListener('click', () => { $('#found').hidden = true; });
$('#found-all').addEventListener('change', (e) => { for (const box of EG.$$('#found-list input')) box.checked = e.target.checked; });
$('#sort').addEventListener('change', async (e) => { state.settings.sort = e.target.value; await save(); render(); });
// Two-step confirmation instead of a blocking confirm() dialog.
let clearTimer = 0;
$('#clear').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  if (!clearTimer) {
    btn.textContent = 'Click again to remove all';
    btn.classList.add('eg-btn-danger');
    clearTimer = setTimeout(() => { clearTimer = 0; btn.textContent = 'Clear all'; btn.classList.remove('eg-btn-danger'); }, 3000);
    return;
  }
  clearTimeout(clearTimer);
  clearTimer = 0;
  btn.textContent = 'Clear all';
  btn.classList.remove('eg-btn-danger');
  state.items = [];
  await save();
  render();
});

load();
