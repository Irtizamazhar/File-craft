/* Editgoo Download Organizer – options page: main folder, file types, rename rules, tester. */
'use strict';
const $ = (id) => document.getElementById(id);
let settings = { ...DO.DEFAULT_SETTINGS };
let editingId = null;

const TYPE_LABEL = { extension: 'File extension is', site: 'Website is', category: 'File type is', regex: 'Matches' };
const PLACEHOLDER = { extension: 'pdf, docx', site: 'example.com', category: 'Images', regex: 'invoice|receipt' };

async function save(message = 'Saved') {
  await chrome.storage.local.set({ settings });
  EG.toast(message, 'ok', 1300);
  renderExample();
  runTest();
}

// ------------------------------------------------------------------ general
function renderGeneral() {
  $('enabled').checked = settings.enabled;
  $('base').value = settings.baseFolder || '';
  $('siteFolders').checked = !!settings.siteFolders;
  renderExample();
}
function renderExample() {
  const sample = DO.buildPath({ filename: 'photo.png', url: 'https://www.example.com/photo.png', mime: 'image/png' }, settings, new Date());
  $('example').textContent = settings.enabled ? `Example: Downloads/${sample.filename}` : 'Sorting is off: Chrome saves files as usual.';
}
$('enabled').addEventListener('change', () => { settings.enabled = $('enabled').checked; save(); });
$('siteFolders').addEventListener('change', () => { settings.siteFolders = $('siteFolders').checked; save(); });
$('base').addEventListener('input', EG.debounce(() => {
  settings.baseFolder = $('base').value.split(/[\\/]+/).map((s) => DO.sanitizeSegment(s)).filter(Boolean).join('/');
  save();
}, 500));

// ------------------------------------------------------------------ file types
function renderCategories() {
  const wrap = $('categories');
  wrap.replaceChildren(...settings.categories.map((cat, index) => {
    const name = EG.el('input', { class: 'eg-input', value: cat.name, 'aria-label': 'Folder name', maxlength: 40 });
    const exts = EG.el('input', { class: 'eg-input eg-mono', value: cat.exts, 'aria-label': `Extensions for ${cat.name}` });
    const del = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: 'Remove type', 'aria-label': `Remove ${cat.name}` });
    del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    const update = EG.debounce(() => {
      settings.categories[index] = { name: DO.sanitizeSegment(name.value, 'Files'), exts: DO.parseExts(exts.value).join(' ') };
      save();
    }, 500);
    name.addEventListener('input', update);
    exts.addEventListener('input', update);
    del.addEventListener('click', () => { settings.categories.splice(index, 1); renderCategories(); save('Type removed'); });
    return EG.el('div', { class: 'op-cat' }, name, exts, del);
  }));
}
$('add-category').addEventListener('click', () => {
  settings.categories.push({ name: 'New folder', exts: '' });
  renderCategories();
  save('Type added');
  EG.$$('.op-cat input', $('categories')).at(-2)?.select();
});
$('reset-categories').addEventListener('click', () => {
  if (!confirm('Reset the file types to the defaults?')) return;
  settings.categories = structuredClone(DO.DEFAULT_CATEGORIES);
  renderCategories();
  save('File types reset');
});

// ------------------------------------------------------------------ rules
function ruleSummary(rule) {
  const when = `${TYPE_LABEL[rule.matchType] || 'When'} ${rule.matchValue}`;
  const opts = [rule.lowercase && 'lowercase', rule.dashes && 'dashes'].filter(Boolean).join(', ');
  return { when, then: `→ ${[settings.baseFolder, rule.folder].filter(Boolean).join('/') || '(main folder)'}/${rule.name}${opts ? ` (${opts})` : ''}` };
}

function iconBtn(path, label, onClick, disabled) {
  const btn = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: label, 'aria-label': label, disabled });
  btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  btn.addEventListener('click', onClick);
  return btn;
}

function renderRules() {
  const rules = settings.rules || [];
  $('rules').hidden = !rules.length;
  $('rules-empty').hidden = !!rules.length;
  $('rules').replaceChildren(...rules.map((rule, i) => {
    const { when, then } = ruleSummary(rule);
    const toggle = EG.el('label', { class: 'eg-switch', title: rule.enabled === false ? 'Turned off' : 'Turned on' },
      EG.el('input', { type: 'checkbox', checked: rule.enabled !== false, 'aria-label': `Rule ${i + 1} on or off` }), EG.el('span'));
    toggle.querySelector('input').addEventListener('change', (e) => { rule.enabled = e.target.checked; renderRules(); save(); });
    const move = (dir) => () => { const [r] = rules.splice(i, 1); rules.splice(i + dir, 0, r); renderRules(); save('Order saved'); };
    return EG.el('div', { class: `eg-list-item op-rule${rule.enabled === false ? ' is-off' : ''}`, dataset: { id: rule.id } },
      toggle,
      EG.el('div', { class: 'op-rule-text' }, EG.el('b', { class: 'eg-truncate' }, when), EG.el('span', { class: 'eg-mono eg-truncate' }, then)),
      iconBtn('<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>', 'Move up', move(-1), i === 0),
      iconBtn('<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>', 'Move down', move(1), i === rules.length - 1),
      iconBtn('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>', 'Edit rule', () => openForm(rule)),
      iconBtn('<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', 'Delete rule', () => {
        rules.splice(i, 1); renderRules(); save('Rule deleted');
      }));
  }));
}

function openForm(rule) {
  editingId = rule ? rule.id : null;
  $('rule-form-title').textContent = rule ? 'Edit rule' : 'New rule';
  $('r-type').value = rule ? rule.matchType : 'extension';
  $('r-value').value = rule ? rule.matchValue : '';
  $('r-folder').value = rule ? rule.folder : '{category}';
  $('r-name').value = rule ? rule.name : '{name}.{ext}';
  $('r-lower').checked = !!(rule && rule.lowercase);
  $('r-dashes').checked = !!(rule && rule.dashes);
  $('r-value').placeholder = PLACEHOLDER[$('r-type').value];
  $('rule-errors').hidden = true;
  $('rule-form').hidden = false;
  $('r-value').focus();
}
$('add-rule').addEventListener('click', () => openForm(null));
$('cancel-rule').addEventListener('click', () => { $('rule-form').hidden = true; });
$('r-type').addEventListener('change', () => { $('r-value').placeholder = PLACEHOLDER[$('r-type').value]; });
$('rule-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const rule = {
    id: editingId || `r${Date.now().toString(36)}`,
    enabled: true,
    matchType: $('r-type').value,
    matchValue: $('r-value').value.trim(),
    folder: $('r-folder').value.trim(),
    name: $('r-name').value.trim(),
    lowercase: $('r-lower').checked,
    dashes: $('r-dashes').checked,
  };
  const errors = DO.validateRule(rule);
  if (errors.length) {
    $('rule-errors').textContent = errors.join(' ');
    $('rule-errors').hidden = false;
    return;
  }
  const rules = settings.rules || (settings.rules = []);
  const at = rules.findIndex((r) => r.id === rule.id);
  if (at >= 0) {
    rule.enabled = rules[at].enabled !== false;
    rules[at] = rule;
  } else {
    rules.push(rule);
  }
  $('rule-form').hidden = true;
  renderRules();
  save(at >= 0 ? 'Rule updated' : 'Rule added');
});
$('tokens').replaceChildren(...DO.TOKEN_NAMES.map((t) => {
  const chip = EG.el('button', { class: 'op-token', type: 'button', title: 'Add to the file name' }, `{${t}}`);
  chip.addEventListener('click', () => { $('r-name').value += `{${t}}`; $('r-name').focus(); });
  return chip;
}));

// ------------------------------------------------------------------ tester
function runTest() {
  const raw = $('t-url').value.trim();
  const out = $('t-result');
  if (!raw) { out.textContent = 'Type a file link or name to see where it will be saved.'; return; }
  const isUrl = /^[a-z][a-z0-9+.-]*:/i.test(raw);
  let filename = raw;
  if (isUrl) { try { filename = decodeURIComponent(new URL(raw).pathname.split('/').pop() || 'download'); } catch { filename = raw; } }
  const site = $('t-site').value.trim();
  const referrer = site && !/^[a-z]+:/i.test(site) ? `https://${site}/` : site;
  const result = DO.buildPath({ filename, url: isUrl ? raw : '', finalUrl: isUrl ? raw : '', referrer }, settings, new Date());
  const rule = result.rule ? (settings.rules || []).find((r) => r.id === result.rule) : null;
  out.replaceChildren(
    settings.enabled ? `Downloads/${result.filename}` : 'Sorting is off: Chrome would save it as usual.',
    EG.el('small', {}, rule ? `Rule used: ${ruleSummary(rule).when}` : `No rule matched: sorted by type (${result.category})${result.site ? `, site ${result.site}` : ''}.`),
  );
}
$('t-url').addEventListener('input', EG.debounce(runTest, 150));
$('t-site').addEventListener('input', EG.debounce(runTest, 150));

(async () => {
  const data = await chrome.storage.local.get('settings');
  settings = { ...DO.DEFAULT_SETTINGS, ...(data.settings || {}) };
  settings.categories = structuredClone(settings.categories && settings.categories.length ? settings.categories : DO.DEFAULT_CATEGORIES);
  settings.rules = structuredClone(settings.rules || []);
  renderGeneral();
  renderCategories();
  renderRules();
})();
