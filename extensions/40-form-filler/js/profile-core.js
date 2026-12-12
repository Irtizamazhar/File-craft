/* Form Filler profiles: field list, validation and storage (popup + service worker). Needs js/sensitive.js.
   A profile only has ordinary contact details; there are no password, card, bank, ID-number or code fields. */
(() => {
  'use strict';
  const FF = {};

  FF.FIELDS = [
    { key: 'firstName', label: 'First name', group: 'Name', auto: 'given-name' },
    { key: 'middleName', label: 'Middle name', group: 'Name', auto: 'additional-name' },
    { key: 'lastName', label: 'Last name', group: 'Name', auto: 'family-name' },
    { key: 'email', label: 'Email', group: 'Contact', type: 'email', auto: 'email' },
    { key: 'phone', label: 'Phone', group: 'Contact', type: 'tel', auto: 'tel' },
    { key: 'company', label: 'Company', group: 'Work', auto: 'organization' },
    { key: 'jobTitle', label: 'Job title', group: 'Work', auto: 'organization-title' },
    { key: 'address1', label: 'Address line 1', group: 'Address', auto: 'address-line1' },
    { key: 'address2', label: 'Address line 2', group: 'Address', auto: 'address-line2' },
    { key: 'city', label: 'City', group: 'Address', auto: 'address-level2' },
    { key: 'state', label: 'State / province', group: 'Address', auto: 'address-level1' },
    { key: 'postalCode', label: 'Postal code', group: 'Address', auto: 'postal-code' },
    { key: 'country', label: 'Country', group: 'Address', auto: 'country-name' },
    { key: 'website', label: 'Website', group: 'Other', type: 'url', auto: 'url' },
    { key: 'birthday', label: 'Birthday (optional)', group: 'Other', type: 'date', auto: 'bday' },
  ];
  FF.GROUPS = ['Name', 'Contact', 'Work', 'Address', 'Other'];
  FF.KEYS = { profiles: 'ff:profiles', defaultId: 'ff:default', settings: 'ff:settings' };
  FF.DEFAULT_SETTINGS = { overwrite: false };
  FF.MAX_CUSTOM = 20;

  FF.newId = () => `p-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  FF.emptyProfile = (name = 'My profile') => {
    const now = Date.now();
    return { id: FF.newId(), name, values: Object.fromEntries(FF.FIELDS.map((f) => [f.key, ''])), custom: [], created: now, updated: now };
  };

  FF.fullName = (p) => ['firstName', 'middleName', 'lastName'].map((k) => p.values?.[k]).filter(Boolean).join(' ');
  FF.summary = (p) => [FF.fullName(p), p.values?.email, p.values?.city].filter(Boolean).join(' · ') || 'Empty profile';

  /** Returns a list of problems; an empty list means the profile can be saved. */
  FF.validate = (p) => {
    const errors = [];
    if (!String(p.name || '').trim()) errors.push('Give the profile a name.');
    const v = p.values || {};
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errors.push('The email address does not look right.');
    if (v.website && !/^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(v.website)) errors.push('The website address does not look right.');
    if (v.birthday && !/^\d{4}-\d{2}-\d{2}$/.test(v.birthday)) errors.push('Use the date picker for the birthday.');
    for (const f of FF.FIELDS) {
      if (f.key === 'phone' || f.key === 'birthday' || f.key === 'postalCode') continue;
      const reason = EGSensitive.sensitiveValue(v[f.key]);
      if (reason) errors.push(`${f.label} looks like a ${reason}. Form Filler does not store payment or bank details.`);
    }
    const labels = new Set();
    (p.custom || []).forEach((c, i) => {
      const label = String(c.label || '').trim();
      const n = `Custom field ${i + 1}`;
      if (!label && !String(c.value || '').trim()) return;
      if (!label) { errors.push(`${n}: add a label (the word to look for in the form).`); return; }
      const word = EGSensitive.sensitiveText(label);
      if (word) errors.push(`${n} (“${label}”): fields about “${word}” are sensitive and cannot be saved.`);
      const reason = EGSensitive.sensitiveValue(c.value);
      if (reason) errors.push(`${n} (“${label}”) looks like a ${reason} and cannot be saved.`);
      if (labels.has(label.toLowerCase())) errors.push(`${n}: the label “${label}” is used twice.`);
      labels.add(label.toLowerCase());
    });
    if ((p.custom || []).length > FF.MAX_CUSTOM) errors.push(`Use at most ${FF.MAX_CUSTOM} custom fields.`);
    return errors;
  };

  /** Clean copy for storage: trimmed values, empty custom rows dropped. */
  FF.clean = (p) => ({
    ...p,
    name: String(p.name || '').trim().slice(0, 40),
    values: Object.fromEntries(FF.FIELDS.map((f) => [f.key, String(p.values?.[f.key] || '').trim()])),
    custom: (p.custom || []).map((c) => ({ label: String(c.label || '').trim().slice(0, 60), value: String(c.value || '').trim().slice(0, 500) }))
      .filter((c) => c.label && c.value),
    updated: Date.now(),
  });

  /** The data handed to the page script: values + custom fields (nothing else). */
  FF.fillData = (p) => ({ values: { ...p.values }, custom: (p.custom || []).map((c) => ({ ...c })) });

  FF.load = async () => {
    const data = await chrome.storage.local.get(Object.values(FF.KEYS));
    const profiles = Array.isArray(data[FF.KEYS.profiles]) ? data[FF.KEYS.profiles] : [];
    let defaultId = data[FF.KEYS.defaultId] || '';
    if (!profiles.some((p) => p.id === defaultId)) defaultId = profiles[0]?.id || '';
    return { profiles, defaultId, settings: { ...FF.DEFAULT_SETTINGS, ...(data[FF.KEYS.settings] || {}) } };
  };

  FF.save = (partial) => {
    const out = {};
    for (const [name, key] of Object.entries(FF.KEYS)) if (partial[name] !== undefined) out[key] = partial[name];
    return chrome.storage.local.set(out);
  };

  (typeof self !== 'undefined' ? self : globalThis).FF = FF;
})();
