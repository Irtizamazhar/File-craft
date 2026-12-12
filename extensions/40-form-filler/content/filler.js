/* Form Filler page script. Injected (together with js/sensitive.js) only when the user asks to fill the page:
   the popup button, the right-click item or the keyboard shortcut. It fills ordinary contact and address fields,
   never touches password, payment, bank, ID-number or one-time-code fields, and never submits a form. */
(() => {
  'use strict';
  if (window.__egFormFiller) return;

  const AUTOCOMPLETE_MAP = {
    'given-name': 'firstName', 'additional-name': 'middleName', 'family-name': 'lastName', name: 'fullName',
    email: 'email', tel: 'phone', 'tel-national': 'phone', organization: 'company', 'organization-title': 'jobTitle',
    'street-address': 'street', 'address-line1': 'address1', 'address-line2': 'address2', 'address-level2': 'city',
    'address-level1': 'state', 'postal-code': 'postalCode', country: 'country', 'country-name': 'country', url: 'website',
    bday: 'birthday', 'bday-day': 'bdayDay', 'bday-month': 'bdayMonth', 'bday-year': 'bdayYear',
  };

  // Tested in order against the field's words (label, name, id, placeholder, aria-label, title); accents removed.
  const RULES = [
    ['email', /\b(e ?mail|email address|correo|courriel)\b/],
    ['middleName', /\b(middle ?name|mname|middle initial|middle)\b/],
    ['firstName', /\b(first ?name|fname|given ?name|forename|vorname|prenom|nombre|nome|voornaam|first)\b/],
    ['lastName', /\b(last ?name|lname|surname|family ?name|nachname|apellidos?|cognome|sobrenome|achternaam|nom(?! complet)|last)\b/],
    ['jobTitle', /\b(job ?title|job|position|occupation|designation|role|beruf|puesto|cargo|poste)\b/],
    ['company', /\b(company|organi[sz]ation|business|employer|firma|empresa|entreprise|societe|azienda|org)\b/],
    ['address2', /\b(address ?(line)? ?2|addr ?2|line ?2|apartment|apt|suite|unit|building|flat|floor)\b/],
    ['address1', /\b(address ?(line)? ?1|address|street|addr ?1?|line ?1|anschrift|strasse|direccion|adresse|indirizzo|endereco)\b/],
    ['postalCode', /\b(zip|zip ?code|postal|postcode|post ?code|plz|codigo postal|code postal|cap|cep)\b/],
    ['city', /\b(city|town|locality|suburb|ort|stadt|ciudad|ville|citta|cidade|plaats)\b/],
    ['state', /\b(state|province|region|county|prefecture|bundesland|provincia|estado)\b/],
    ['country', /\b(country|nation|land|pais|pays|paese)\b/],
    ['phone', /\b(phone|telephone|tel|mobile|cell|telefon|telefono|telefone|handy|whatsapp|contact number)\b/],
    ['website', /\b(website|web ?site|homepage|home ?page|url|www|portfolio|web)\b/],
    ['birthday', /\b(birth ?day|birth ?date|date of birth|dob|bday|geburtsdatum|fecha de nacimiento|date de naissance)\b/],
    ['fullName', /\b(full ?name|your ?name|name|nombre completo|nom complet)\b/],
  ];
  const NOT_A_PERSON_NAME = /\b(user|username|login|account|nick|nickname|display|screen|file|domain|host|server|company|business|org|organi[sz]ation|first|last|middle|given|family|sur|product|item|group|team|event|project|site|pet)\b/;
  const SKIP_TYPES = new Set(['hidden', 'search', 'submit', 'button', 'reset', 'image', 'file', 'checkbox', 'radio', 'range', 'color', 'week', 'time', 'datetime-local']);

  const words = (s) => String(s || '').replace(/ß/g, 'ss').replace(/([a-z])([A-Z])/g, '$1 $2').normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2').replace(/[^a-z0-9]+/g, ' ').trim();

  function collect(root, out) {
    for (const el of root.querySelectorAll('input, textarea, select')) out.push(el);
    for (const node of root.querySelectorAll('*')) if (node.shadowRoot) collect(node.shadowRoot, out);
    return out;
  }

  /** The words that describe a field. The field's own value is never included. */
  function hintText(el) {
    const parts = [];
    for (const label of el.labels || []) parts.push(label.textContent);
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) for (const id of labelledBy.split(/\s+/)) parts.push(el.getRootNode().getElementById?.(id)?.textContent || '');
    for (const attr of ['aria-label', 'placeholder', 'title', 'name', 'id', 'data-name', 'data-field']) parts.push(el.getAttribute(attr) || '');
    return parts.join(' ').slice(0, 400);
  }

  function sensitiveReason(el, hint) {
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (type === 'password') return 'password field';
    if (EGSensitive.sensitiveAutocomplete(el.getAttribute('autocomplete'))) return 'autocomplete';
    return EGSensitive.sensitiveText(hint);
  }

  function isVisible(el) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    // Off-page "honeypot" fields used to catch bots.
    if (rect.right + window.scrollX < 0 || rect.bottom + window.scrollY < 0) return false;
    return true;
  }

  function autocompleteKey(el) {
    const tokens = String(el.getAttribute('autocomplete') || '').toLowerCase().split(/\s+/).filter(Boolean);
    for (let i = tokens.length - 1; i >= 0; i--) if (AUTOCOMPLETE_MAP[tokens[i]]) return AUTOCOMPLETE_MAP[tokens[i]];
    return '';
  }

  function matchKey(el, hint, custom) {
    const fromAuto = autocompleteKey(el);
    if (fromAuto) return { key: fromAuto };
    const w = ` ${words(hint)} `;
    for (let i = 0; i < custom.length; i++) {
      const label = words(custom[i].label);
      if (label && w.includes(` ${label} `)) return { key: 'custom', index: i };
    }
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (type === 'email') return { key: 'email' };
    if (type === 'tel') return { key: 'phone' };
    if (type === 'url') return { key: 'website' };
    for (const [key, re] of RULES) {
      if (!re.test(w)) continue;
      if (key === 'fullName' && NOT_A_PERSON_NAME.test(w)) continue;
      return { key };
    }
    return null;
  }

  function valueFor(match, data, el) {
    const v = data.values || {};
    const multiLine = el instanceof HTMLTextAreaElement;
    const [year, month, day] = String(v.birthday || '').split('-');
    switch (match.key) {
      case 'custom': return data.custom[match.index]?.value || '';
      case 'fullName': return ['firstName', 'middleName', 'lastName'].map((k) => v[k]).filter(Boolean).join(' ');
      case 'street': return [v.address1, v.address2].filter(Boolean).join(multiLine ? '\n' : ', ');
      case 'address1': return multiLine ? [v.address1, v.address2].filter(Boolean).join('\n') : v.address1 || '';
      case 'bdayDay': return day ? String(Number(day)) : '';
      case 'bdayMonth': return month ? String(Number(month)) : '';
      case 'bdayYear': return year || '';
      default: return v[match.key] || '';
    }
  }

  const norm = (s) => words(s);
  let regionNames = null;
  function regionName(code) {
    try {
      regionNames = regionNames || new Intl.DisplayNames(['en'], { type: 'region' });
      return norm(regionNames.of(code.toUpperCase()));
    } catch { return ''; }
  }

  function pickOption(select, value, key) {
    const target = norm(value);
    if (!target) return null;
    const options = [...select.options].filter((o) => !o.disabled && o.value !== '');
    let found = options.find((o) => norm(o.value) === target || norm(o.textContent) === target);
    if (!found && key === 'country') {
      found = options.find((o) => /^[a-z]{2}$/i.test(o.value.trim()) && regionName(o.value.trim()) === target);
      if (!found && /^[a-z]{2}$/.test(target)) {
        const name = regionName(target);
        found = options.find((o) => norm(o.textContent) === name);
      }
    }
    if (!found && key === 'bdayMonth') {
      const monthName = norm(new Date(2000, Number(value) - 1, 1).toLocaleString('en', { month: 'long' }));
      found = options.find((o) => norm(o.value) === String(Number(value)) || norm(o.textContent).startsWith(monthName.slice(0, 3)));
    }
    if (!found && target.length >= 3) found = options.find((o) => norm(o.textContent).startsWith(target));
    return found || null;
  }

  function setNativeValue(el, value) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    // Frameworks (React, Vue, Angular) listen for these events.
    el.dispatchEvent(el instanceof HTMLSelectElement ? new Event('input', { bubbles: true })
      : new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: value }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function flash(el) {
    const before = { outline: el.style.outline, outlineOffset: el.style.outlineOffset };
    el.style.outline = '2px solid #f04457';
    el.style.outlineOffset = '1px';
    setTimeout(() => { el.style.outline = before.outline; el.style.outlineOffset = before.outlineOffset; }, 1600);
  }

  const LABELS = {
    firstName: 'First name', middleName: 'Middle name', lastName: 'Last name', fullName: 'Full name', email: 'Email', phone: 'Phone',
    company: 'Company', jobTitle: 'Job title', street: 'Street address', address1: 'Address', address2: 'Address line 2', city: 'City',
    state: 'State', postalCode: 'Postal code', country: 'Country', website: 'Website', birthday: 'Birthday', bdayDay: 'Birth day',
    bdayMonth: 'Birth month', bdayYear: 'Birth year',
  };

  /**
   * data: { values, custom } from the chosen profile. options: { overwrite, dryRun }.
   * Returns { filled, sensitive, alreadyFilled, unmatched, fields: [label] } and never submits anything.
   */
  function fill(data, options = {}) {
    const result = { filled: 0, sensitive: 0, alreadyFilled: 0, unmatched: 0, fields: [] };
    const custom = Array.isArray(data?.custom) ? data.custom : [];
    for (const el of collect(document, [])) {
      const type = (el.getAttribute('type') || '').toLowerCase();
      if (el instanceof HTMLInputElement && SKIP_TYPES.has(type)) continue;
      if (el.disabled || el.readOnly || !isVisible(el)) continue;
      const hint = hintText(el);
      if (sensitiveReason(el, hint)) { result.sensitive++; continue; }
      const match = matchKey(el, hint, custom);
      const value = match ? valueFor(match, data, el) : '';
      if (!match || !value) { result.unmatched++; continue; }
      if (type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) { result.unmatched++; continue; }
      if (type === 'number' && !/^-?\d+(\.\d+)?$/.test(value)) { result.unmatched++; continue; }
      if (EGSensitive.sensitiveValue(value) && match.key !== 'phone') { result.sensitive++; continue; }

      if (el instanceof HTMLSelectElement) {
        const hasChoice = el.value !== '' && el.selectedIndex > 0;
        if (hasChoice && !options.overwrite) { result.alreadyFilled++; continue; }
        const option = pickOption(el, value, match.key);
        if (!option) { result.unmatched++; continue; }
        if (!options.dryRun) { setNativeValue(el, option.value); flash(el); }
      } else {
        if (el.value.trim() && !options.overwrite) { result.alreadyFilled++; continue; }
        if (!options.dryRun) {
          const max = el.maxLength > 0 ? el.maxLength : Infinity;
          setNativeValue(el, value.slice(0, max));
          flash(el);
        }
      }
      result.filled++;
      result.fields.push(match.key === 'custom' ? custom[match.index].label : LABELS[match.key] || match.key);
    }
    return result;
  }

  window.__egFormFiller = { fill, scan: (data) => fill(data, { dryRun: true, overwrite: true }) };
})();
