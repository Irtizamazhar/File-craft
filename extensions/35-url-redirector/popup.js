/* Editgoo URL Redirector – popup: rules list, add/edit form with validation, tester. */
'use strict';
const $ = (id) => document.getElementById(id);
let rules = [];
let enabled = true;
let nextId = 1;
let granted = [];
let ruleErrors = {};
let editingId = null;
let regexCheck = { regex: null, ok: true, pending: false };
let showTab;

const HINTS = {
  url: ['https://old-site.com/page', 'https://new-site.com/page', 'The full address. Only this exact page is redirected.', 'The full address to open instead.'],
  wildcard: ['https://old-site.com/blog/*', 'https://new-site.com/articles/$1', '* matches any text, e.g. https://*.old-site.com/*', 'Use $1, $2 … for the text matched by each *.'],
  regex: ['^https://(www\\.)?old-site\\.com/(.*)$', 'https://new-site.com/\\2', 'Chrome (RE2) syntax; no lookarounds or backreferences.', 'Use \\1 or $1 for groups.'],
  domain: ['old-site.com', 'new-site.com', 'Also matches www. Path, query and port are kept.', 'Only the domain changes.'],
};

const save = () => chrome.storage.local.set({ rules, nextId });

async function refreshGranted() {
  ({ origins: granted = [] } = await chrome.permissions.getAll());
}
const needsAccess = (rule) => !UR.covered(UR.originsFor(rule), granted);
const patternsFor = (rule) => UR.originsFor(rule) || ['<all_urls>'];

// ------------------------------------------------------------------ rules list
function iconBtn(path, label, onClick) {
  const btn = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: label, 'aria-label': label });
  btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  btn.addEventListener('click', onClick);
  return btn;
}

function renderRules() {
  const list = $('rules');
  list.replaceChildren(...rules.map((rule) => {
    const d = UR.describe(rule);
    const toggle = EG.el('label', { class: 'eg-switch', title: rule.enabled === false ? 'Off' : 'On' },
      EG.el('input', { type: 'checkbox', checked: rule.enabled !== false, 'aria-label': `Turn rule ${d.from} on or off` }), EG.el('span'));
    toggle.querySelector('input').addEventListener('change', (e) => { rule.enabled = e.target.checked; save(); renderRules(); });
    const body = EG.el('div', { class: 'ur-body' },
      EG.el('span', { class: 'eg-badge eg-badge-muted ur-type' }, UR.TYPES[rule.type]),
      EG.el('span', { class: 'ur-from eg-truncate', title: d.from }, d.from),
      EG.el('span', { class: 'ur-to eg-truncate', title: d.to }, `→ ${d.to}`));
    if (needsAccess(rule)) {
      const allow = EG.el('button', { type: 'button' }, 'Allow');
      allow.addEventListener('click', async () => {
        const ok = await chrome.permissions.request({ origins: patternsFor(rule) }); // first await
        if (ok) EG.toast('Access allowed', 'ok');
        await refreshGranted();
        renderRules();
      });
      const where = UR.originsFor(rule) ? UR.originsFor(rule)[0].replace(/^\*:\/\/|\/\*$/g, '') : 'all sites';
      body.append(EG.el('span', { class: 'ur-warn' }, `Needs access to ${where} · `, allow));
    }
    if (ruleErrors[rule.id]) body.append(EG.el('span', { class: 'ur-err' }, `Chrome refused this rule: ${ruleErrors[rule.id]}`));
    const actions = EG.el('div', { class: 'ur-actions' },
      iconBtn('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>', 'Edit rule', () => openForm(rule)),
      iconBtn('<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', 'Delete rule', () => {
        rules = rules.filter((r) => r.id !== rule.id);
        save();
        renderRules();
        EG.toast('Rule deleted');
      }));
    return EG.el('div', { class: `eg-list-item ur-rule${rule.enabled === false ? ' is-off' : ''}`, dataset: { id: rule.id } }, toggle, body, actions);
  }));
  list.hidden = !rules.length;
  $('rules-empty').hidden = !!rules.length;
  const on = rules.filter((r) => r.enabled !== false).length;
  $('summary').textContent = rules.length ? `${on} of ${rules.length} rule${rules.length === 1 ? '' : 's'} on` : 'No rules yet';
  const all = UR.covered(null, granted);
  $('access-text').textContent = all ? 'Access: all sites' : 'Access: only the sites you allowed';
  $('allow-all').hidden = all;
}

$('enabled').addEventListener('change', async (e) => {
  enabled = e.target.checked;
  await chrome.storage.local.set({ enabled });
  EG.toast(enabled ? 'Redirects are on' : 'All redirects paused', enabled ? 'ok' : 'info');
});
$('allow-all').addEventListener('click', async () => {
  const ok = await chrome.permissions.request({ origins: ['<all_urls>'] }); // first await
  if (ok) EG.toast('Access to all sites allowed', 'ok');
  await refreshGranted();
  renderRules();
});
$('first-rule').addEventListener('click', (e) => { e.preventDefault(); openForm(null); });

// ------------------------------------------------------------------ form
function formRule() {
  return {
    id: editingId ?? nextId,
    enabled: editingId ? (rules.find((r) => r.id === editingId)?.enabled !== false) : true,
    type: $('type').value,
    from: $('from').value.trim(),
    to: $('to').value.trim(),
    subdomains: $('type').value === 'domain' && $('subdomains').checked,
    subFrames: $('subframes').checked,
  };
}

function applyHints() {
  const [fromPh, toPh, fromHint, toHint] = HINTS[$('type').value];
  $('from').placeholder = fromPh;
  $('to').placeholder = toPh;
  $('from-hint').textContent = fromHint;
  $('to-hint').textContent = toHint;
  $('subdomains-row').hidden = $('type').value !== 'domain';
}

function updateAccessNote() {
  const rule = formRule();
  const patterns = rule.from ? UR.originsFor(rule) : [];
  let text = '';
  if (rule.from && !UR.covered(patterns, granted)) {
    text = patterns ? `Chrome will ask for access to ${patterns[0].replace(/^\*:\/\/|\/\*$/g, '')} so this redirect can work.` : 'This rule can match any site, so Chrome will ask for access to all sites.';
  }
  $('access-note').textContent = text;
}

/** Ask Chrome whether it accepts the rule's regular expression (RE2), before Save is pressed. */
const checkRegex = EG.debounce(async () => {
  const rule = formRule();
  let regex = null;
  try { regex = rule.type === 'regex' || rule.type === 'wildcard' ? UR.regexFor(rule) : null; } catch { regex = null; }
  if (!regex) { regexCheck = { regex: null, ok: true, pending: false }; $('save').disabled = false; return; }
  const res = await chrome.declarativeNetRequest.isRegexSupported({ regex, isCaseSensitive: false });
  regexCheck = { regex, ok: res.isSupported, pending: false };
  $('save').disabled = false;
}, 250);

function onFormInput() {
  $('errors').hidden = true;
  updateAccessNote();
  regexCheck.pending = true;
  $('save').disabled = true;
  checkRegex();
}
for (const id of ['type', 'from', 'to', 'subdomains', 'subframes']) $(id).addEventListener('input', onFormInput);
$('type').addEventListener('change', () => { applyHints(); onFormInput(); });

function openForm(rule) {
  editingId = rule ? rule.id : null;
  $('type').value = rule ? rule.type : 'url';
  $('from').value = rule ? rule.from : '';
  $('to').value = rule ? rule.to : '';
  $('subdomains').checked = !!(rule && rule.subdomains);
  $('subframes').checked = !!(rule && rule.subFrames);
  $('tab-edit').textContent = rule ? 'Edit rule' : 'Add rule';
  $('save').textContent = rule ? 'Save changes' : 'Save rule';
  $('cancel').hidden = !rule;
  $('errors').hidden = true;
  applyHints();
  updateAccessNote();
  regexCheck = { regex: null, ok: true, pending: false };
  if (rule) onFormInput();
  showTab('edit');
  $('from').focus();
}
$('cancel').addEventListener('click', () => { openForm(null); showTab('rules'); });

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const rule = formRule();
  let currentRegex = null;
  try { currentRegex = rule.type === 'regex' || rule.type === 'wildcard' ? UR.regexFor(rule) : null; } catch { currentRegex = null; }
  const regexOk = !currentRegex || regexCheck.regex !== currentRegex || regexCheck.ok;
  const errors = UR.validate(rule, rules, regexOk);
  if (errors.length) {
    $('errors').textContent = errors.join(' ');
    $('errors').hidden = false;
    return;
  }
  const at = rules.findIndex((r) => r.id === rule.id);
  if (at >= 0) rules[at] = rule; else { rules.push(rule); nextId = rule.id + 1; }
  save(); // started before the permission prompt; the background updates Chrome's rules on its own
  const wasEditing = at >= 0;
  openForm(null);
  showTab('rules');
  renderRules();
  if (needsAccess(rule)) {
    const ok = await chrome.permissions.request({ origins: patternsFor(rule) }); // first await: needs the click
    await refreshGranted();
    renderRules();
    EG.toast(ok ? 'Rule saved and access allowed' : 'Rule saved. It works once you allow access.', ok ? 'ok' : 'info', 3000);
  } else {
    EG.toast(wasEditing ? 'Rule updated' : 'Rule saved', 'ok');
  }
});

// ------------------------------------------------------------------ tester
function runTest() {
  const raw = $('test-url').value.trim();
  const out = $('test-result');
  out.classList.toggle('eg-muted', !raw);
  if (!raw) { out.textContent = 'Type an address to see where your rules send it.'; return; }
  let url = raw;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `https://${url}`;
  try { url = new URL(url).href; } catch { out.textContent = 'That is not a valid web address.'; return; }
  const active = enabled ? rules : [];
  const { steps, loop } = UR.chain(url, active);
  if (!enabled) { out.textContent = 'Redirects are paused.'; return; }
  if (!steps.length) { out.replaceChildren('No rule matches. The page opens normally.'); return; }
  out.replaceChildren(...steps.map((s) => EG.el('div', { class: 'ur-step' }, `→ ${s.result}`, EG.el('small', {}, `${UR.TYPES[s.rule.type]}: ${UR.describe(s.rule).from}`))));
  if (loop) out.append(EG.el('div', { class: 'eg-notice eg-notice-error' }, 'These rules redirect in a loop. Chrome would stop with "too many redirects".'));
}
$('test-url').addEventListener('input', EG.debounce(runTest, 150));

(async () => {
  const data = await chrome.storage.local.get(['rules', 'enabled', 'nextId', 'ruleErrors']);
  rules = data.rules || [];
  enabled = data.enabled !== false;
  nextId = data.nextId || (rules.reduce((m, r) => Math.max(m, r.id), 0) + 1);
  ruleErrors = data.ruleErrors || {};
  $('enabled').checked = enabled;
  showTab = EG.tabs(document.querySelector('.eg-tabs'), (name) => { if (name === 'test') runTest(); });
  applyHints();
  await refreshGranted();
  renderRules();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.ruleErrors) { ruleErrors = changes.ruleErrors.newValue || {}; renderRules(); }
  });
})();
