'use strict';
/* Form Filler popup: pick a profile and fill the current page (activeTab, only on click); manage profiles. */

const $ = (sel) => document.querySelector(sel);
let state = { profiles: [], defaultId: '', settings: { ...FF.DEFAULT_SETTINGS } };
let editing = null; // profile being edited (copy)
let showTab = null;

const ICONS = {
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/></svg>',
  pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="15" x2="15" y1="12" y2="18"/><line x1="12" x2="18" y1="15" y2="15"/><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
  trash: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  x: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
};
function svg(name) {
  const tpl = document.createElement('template');
  tpl.innerHTML = ICONS[name]; // static markup from this file
  return tpl.content.firstChild;
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const currentProfile = () => state.profiles.find((p) => p.id === $('#profile-select').value) || state.profiles.find((p) => p.id === state.defaultId) || state.profiles[0];

// ------------------------------------------------------------------ page access
async function runInPage(func, args) {
  const tab = await EG.activeTab();
  if (!tab?.id || !EG.canScript(tab.url)) throw new Error('restricted');
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['js/sensitive.js', 'content/filler.js'] });
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
  return result;
}

function showPageError(err) {
  const box = $('#page-error');
  box.textContent = err?.message === 'restricted'
    ? 'Chrome does not let extensions fill forms on this page (browser pages, the Web Store or other extensions).'
    : 'This page cannot be filled. Reload it and try again.';
  box.hidden = false;
  $('#fill').disabled = true;
  $('#scan').textContent = '';
}

async function scanPage() {
  const profile = currentProfile();
  if (!profile) return;
  try {
    const r = await runInPage((data) => window.__egFormFiller.scan(data), [FF.fillData(profile)]);
    $('#page-error').hidden = true;
    $('#fill').disabled = false;
    $('#scan').textContent = r.filled
      ? `On this page: ${plural(r.filled, 'field')} to fill${r.sensitive ? `, ${plural(r.sensitive, 'sensitive field')} will be skipped` : ''}.`
      : `No fields on this page match this profile${r.sensitive ? ` (${plural(r.sensitive, 'sensitive field')} skipped)` : ''}.`;
  } catch (err) { showPageError(err); }
}

async function fillPage() {
  const profile = currentProfile();
  if (!profile) return;
  $('#fill').disabled = true;
  try {
    const r = await runInPage((data, options) => window.__egFormFiller.fill(data, options), [FF.fillData(profile), { overwrite: !!state.settings.overwrite }]);
    const box = $('#result');
    const extra = [];
    if (r.sensitive) extra.push(`skipped ${plural(r.sensitive, 'sensitive field')}`);
    if (r.alreadyFilled) extra.push(`left ${r.alreadyFilled} with existing text`);
    box.className = `eg-notice ${r.filled ? 'eg-notice-ok' : 'eg-notice-warn'}`;
    box.replaceChildren(
      EG.el('b', {}, r.filled ? `Filled ${plural(r.filled, 'field')}` : 'Nothing was filled'),
      extra.length ? `, ${extra.join(', ')}.` : '.',
      r.fields.length ? EG.el('span', { class: 'fields' }, r.fields.join(', ')) : null,
    );
    box.hidden = false;
  } catch (err) { showPageError(err); return; }
  $('#fill').disabled = false;
}

// ------------------------------------------------------------------ fill panel
function renderFillPanel() {
  const has = state.profiles.length > 0;
  $('#no-profile').hidden = has;
  $('#fill-box').hidden = !has;
  const select = $('#profile-select');
  select.replaceChildren(...state.profiles.map((p) => EG.el('option', { value: p.id }, p.name)));
  if (has) select.value = state.defaultId || state.profiles[0].id;
  $('#overwrite').checked = !!state.settings.overwrite;
}

// ------------------------------------------------------------------ profiles panel
function armedButton(label, action) {
  const btn = EG.el('button', { type: 'button', class: 'eg-icon-btn delete', title: label, 'aria-label': label }, svg('trash'));
  let timer = 0;
  btn.addEventListener('click', () => {
    if (btn.classList.contains('armed')) { clearTimeout(timer); action(); return; }
    btn.classList.add('armed');
    btn.replaceChildren('Delete?');
    timer = setTimeout(() => { btn.classList.remove('armed'); btn.replaceChildren(svg('trash')); }, 3000);
  });
  return btn;
}

function renderProfileList() {
  const list = $('#profile-list');
  if (!state.profiles.length) {
    list.replaceChildren(EG.el('div', { class: 'empty-small' }, 'No profiles yet. Click “New profile”.'));
    return;
  }
  list.replaceChildren(...state.profiles.map((p) => {
    const isDefault = p.id === state.defaultId;
    return EG.el('div', { class: 'eg-list-item', dataset: { id: p.id } },
      EG.el('span', { class: 'profile-main' },
        EG.el('span', { class: 'profile-name' }, EG.el('span', { class: 'eg-truncate' }, p.name), isDefault ? EG.el('span', { class: 'eg-badge eg-badge-ok' }, 'Default') : null),
        EG.el('span', { class: 'profile-sub eg-truncate' }, FF.summary(p))),
      EG.el('span', { class: 'item-actions' },
        EG.el('button', { type: 'button', class: `eg-icon-btn make-default${isDefault ? ' is-default' : ''}`, title: isDefault ? 'Default profile' : 'Make default', 'aria-label': `Make ${p.name} the default profile`, 'aria-pressed': String(isDefault), onclick: () => setDefault(p.id) }, svg('star')),
        EG.el('button', { type: 'button', class: 'eg-icon-btn edit', title: 'Edit', 'aria-label': `Edit ${p.name}`, onclick: () => openForm(p) }, svg('pencil')),
        EG.el('button', { type: 'button', class: 'eg-icon-btn duplicate', title: 'Duplicate', 'aria-label': `Duplicate ${p.name}`, onclick: () => duplicate(p) }, svg('copy')),
        armedButton(`Delete ${p.name}`, () => removeProfile(p.id))));
  }));
}

function renderAll() {
  renderFillPanel();
  renderProfileList();
}

async function setDefault(id) {
  state.defaultId = id;
  await FF.save({ defaultId: id });
  renderAll();
}

async function duplicate(p) {
  const copy = { ...structuredClone(p), id: FF.newId(), name: `${p.name} (copy)`.slice(0, 40), created: Date.now(), updated: Date.now() };
  state.profiles.push(copy);
  await FF.save({ profiles: state.profiles });
  renderAll();
  EG.toast('Profile duplicated', 'ok');
}

async function removeProfile(id) {
  state.profiles = state.profiles.filter((p) => p.id !== id);
  if (state.defaultId === id) state.defaultId = state.profiles[0]?.id || '';
  await FF.save({ profiles: state.profiles, defaultId: state.defaultId });
  renderAll();
  EG.toast('Profile deleted');
}

// ------------------------------------------------------------------ profile form
function buildFieldGroups() {
  const wide = new Set(['email', 'address1', 'address2', 'website']);
  $('#field-groups').replaceChildren(...FF.GROUPS.map((group) => EG.el('fieldset', { class: 'group' }, EG.el('legend', {}, group),
    ...FF.FIELDS.filter((f) => f.group === group).map((f) => EG.el('label', { class: `eg-field${wide.has(f.key) ? ' wide' : ''}` },
      EG.el('span', { class: 'eg-label' }, f.label),
      EG.el('input', { class: 'eg-input', id: `f-${f.key}`, type: f.type || 'text', autocomplete: 'off', maxlength: '200' }))))));
}

function customRow(c = { label: '', value: '' }) {
  return EG.el('div', { class: 'custom-row' },
    EG.el('input', { class: 'eg-input c-label', placeholder: 'Label, e.g. Referral', 'aria-label': 'Custom field label', value: c.label, maxlength: '60' }),
    EG.el('input', { class: 'eg-input c-value', placeholder: 'Value', 'aria-label': 'Custom field value', value: c.value, maxlength: '500' }),
    EG.el('button', { type: 'button', class: 'eg-icon-btn', title: 'Remove', 'aria-label': 'Remove custom field', onclick: (ev) => ev.currentTarget.closest('.custom-row').remove() }, svg('x')));
}

function openForm(profile, isNew = false) {
  editing = { ...structuredClone(profile), isNew };
  $('#form-heading').textContent = isNew ? 'New profile' : `Edit “${profile.name}”`;
  $('#p-name').value = profile.name;
  for (const f of FF.FIELDS) $(`#f-${f.key}`).value = profile.values?.[f.key] || '';
  $('#custom-rows').replaceChildren(...(profile.custom || []).map(customRow));
  $('#form-errors').hidden = true;
  $('#profile-list-view').hidden = true;
  $('#profile-form').hidden = false;
  $('#p-name').focus();
}

function closeForm() {
  editing = null;
  $('#profile-form').hidden = true;
  $('#profile-list-view').hidden = false;
}

function readForm() {
  return {
    ...editing,
    name: $('#p-name').value,
    values: Object.fromEntries(FF.FIELDS.map((f) => [f.key, $(`#f-${f.key}`).value])),
    custom: [...document.querySelectorAll('.custom-row')].map((row) => ({ label: row.querySelector('.c-label').value, value: row.querySelector('.c-value').value })),
  };
}

async function saveForm(event) {
  event.preventDefault();
  const draft = readForm();
  const errors = FF.validate(draft);
  if (errors.length) {
    $('#form-errors').replaceChildren(...errors.map((e) => EG.el('div', {}, e)));
    $('#form-errors').hidden = false;
    $('#form-errors').scrollIntoView({ block: 'center' });
    return;
  }
  const { isNew, ...rest } = draft;
  const profile = FF.clean(rest);
  const index = state.profiles.findIndex((p) => p.id === profile.id);
  if (index >= 0) state.profiles[index] = profile;
  else state.profiles.push(profile);
  if (!state.defaultId) state.defaultId = profile.id;
  await FF.save({ profiles: state.profiles, defaultId: state.defaultId });
  closeForm();
  renderAll();
  EG.toast(isNew ? 'Profile saved' : 'Profile updated', 'ok');
  scanPage();
}

// ------------------------------------------------------------------ events
$('#fill').addEventListener('click', fillPage);
$('#profile-select').addEventListener('change', async () => {
  state.defaultId = $('#profile-select').value;
  await FF.save({ defaultId: state.defaultId });
  renderProfileList();
  $('#result').hidden = true;
  scanPage();
});
$('#overwrite').addEventListener('change', async () => {
  state.settings.overwrite = $('#overwrite').checked;
  await FF.save({ settings: state.settings });
});
$('#create-first').addEventListener('click', () => { showTab('profiles'); openForm(FF.emptyProfile('Personal'), true); });
$('#new-profile').addEventListener('click', () => openForm(FF.emptyProfile(state.profiles.length ? `Profile ${state.profiles.length + 1}` : 'Personal'), true));
$('#form-back').addEventListener('click', closeForm);
$('#cancel-profile').addEventListener('click', closeForm);
$('#add-custom').addEventListener('click', () => {
  if (document.querySelectorAll('.custom-row').length >= FF.MAX_CUSTOM) { EG.toast(`At most ${FF.MAX_CUSTOM} custom fields.`, 'error'); return; }
  const row = customRow();
  $('#custom-rows').append(row);
  row.querySelector('input').focus();
});
$('#profile-form').addEventListener('submit', saveForm);

(async function init() {
  buildFieldGroups();
  state = await FF.load();
  showTab = EG.tabs(document.querySelector('.eg-tabs'));
  renderAll();
  if (state.profiles.length) scanPage();
})();
