/* Form Recovery field rules for the page (no listeners here). Which fields may be saved, how a field is named
   (key) so it can be found again, and the restore action the popup calls after you click "Restore".
   Needs js/sensitive.js first. Defines window.__egFRFields. */
(() => {
  'use strict';
  if (window.__egFRFields) return;
  const S = self.EGSensitive;

  const TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'number']);
  const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_ga|ref_src)$/i;
  const FORM_SENSITIVE = 'input[type=password i],[autocomplete*="cc-" i],[autocomplete*="password" i],[autocomplete*="one-time-code" i],[autocomplete*="transaction-" i]';
  const MAX_CHARS = 20000;

  const normUrl = (href) => {
    const u = new URL(href);
    u.hash = '';
    for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
    return u.origin + u.pathname + (u.searchParams.toString() ? `?${u.searchParams}` : '');
  };
  const clean = (text, max = 80) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, max);

  /** Only plain text inputs and textareas are ever considered. */
  function candidate(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    return TYPES.has((el.getAttribute('type') || 'text').toLowerCase());
  }

  function labelOf(el) {
    const parts = [];
    if (el.labels) for (const l of el.labels) parts.push(l.textContent);
    const by = el.getAttribute('aria-labelledby');
    if (by) for (const id of by.split(/\s+/)) parts.push(document.getElementById(id)?.textContent || '');
    parts.push(el.getAttribute('aria-label'), el.getAttribute('placeholder'), el.getAttribute('title'));
    return clean(parts.filter(Boolean).join(' '));
  }

  /** All candidate fields of the page in document order, with a stable key: form number + name/id/label (+ #n). */
  function keyedFields() {
    const forms = [...document.forms];
    const seen = new Map();
    const out = [];
    for (const el of document.querySelectorAll('input, textarea')) {
      if (!candidate(el)) continue;
      const formIndex = el.form ? forms.indexOf(el.form) : -1;
      const label = labelOf(el);
      const base = `${formIndex >= 0 ? `form${formIndex + 1}` : 'page'}/${clean(el.getAttribute('name') || el.id || label || el.tagName.toLowerCase(), 60)}`;
      const n = (seen.get(base) || 0) + 1;
      seen.set(base, n);
      out.push({ el, key: n > 1 ? `${base}#${n}` : base, label: label || clean(el.getAttribute('name') || el.id, 60) || 'Text field' });
    }
    return out;
  }

  /**
   * Why a field must not be saved ('' = it may be saved). Checks the field type, its autocomplete token, its
   * name/id/label/placeholder, the rest of its form (login and payment forms are skipped entirely) and privacy marks.
   */
  function exclusion(el, settings = {}) {
    if (!candidate(el)) return 'type';
    if (el.isContentEditable) return 'contenteditable';
    if (el.disabled || el.readOnly) return 'read-only';
    if (el.closest('[data-private]')) return 'private';
    const ac = el.getAttribute('autocomplete') || '';
    if (S.sensitiveAutocomplete(ac) || /password|one-time-code/i.test(ac)) return 'sensitive';
    const text = [el.getAttribute('name'), el.id, labelOf(el), ac].filter(Boolean).join(' ');
    if (S.sensitiveText(text)) return 'sensitive';
    const form = el.form || el.closest('form');
    if (form) {
      if (form.querySelector(FORM_SENSITIVE)) return 'sensitive-form';
      for (const other of form.querySelectorAll('input, textarea')) {
        if (other === el || other.type === 'hidden') continue;
        if (S.sensitiveText([other.getAttribute('name'), other.id, labelOf(other)].filter(Boolean).join(' '))) return 'sensitive-form';
      }
    }
    if (settings.skipOff !== false && /^off$/i.test(ac.trim())) return 'autocomplete-off';
    return '';
  }

  /** Value checks: card numbers, IBANs and SSNs are never saved, even in an ordinary field. */
  const sensitiveValue = (value) => S.sensitiveValue(value) || S.sensitiveInText(value);

  function fill(el, value) {
    el.focus({ preventScroll: true });
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /** Puts saved text back into its field. Called only from the popup, after a click on "Restore". */
  function restore(entry, settings = {}) {
    const f = keyedFields().find((x) => x.key === entry.key);
    if (!f) return { error: 'not-found' };
    if (exclusion(f.el, settings)) return { error: 'sensitive' };
    f.el.scrollIntoView({ block: 'center' });
    fill(f.el, String(entry.value || '').slice(0, MAX_CHARS));
    f.el.animate?.([{ boxShadow: '0 0 0 3px rgba(240,68,87,.6)' }, { boxShadow: '0 0 0 3px rgba(240,68,87,0)' }], { duration: 1400 });
    return { ok: true };
  }

  /** Which of the given keys have a field on the page now. */
  function present(keys) {
    const have = new Set(keyedFields().map((f) => f.key));
    return keys.map((k) => have.has(k));
  }

  window.__egFRFields = { TYPES, MAX_CHARS, normUrl, candidate, keyedFields, exclusion, sensitiveValue, restore, present, labelOf };
})();
