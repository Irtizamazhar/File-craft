/* Editgoo URL Redirector – rule logic shared by the popup and the service worker (window.UR / self.UR).
   The same functions build the declarativeNetRequest rules and power the built-in tester, so what you test is what
   Chrome does. */
(() => {
  'use strict';
  const TYPES = { url: 'Exact URL', wildcard: 'Wildcard (*)', regex: 'Regular expression', domain: 'Domain → domain' };
  const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  // "$1" (JavaScript style) and "\1" (Chrome style) both work in targets.
  const toChromeSub = (to) => String(to).replace(/\$(\d)/g, '\\$1');
  // For the tester (JS String.replace): a lone "$" is literal in Chrome, "\0" is the whole match.
  const toJsSub = (to) => String(to)
    .replace(/\$(?!\d)/g, () => '$$')
    .replace(/\\0|\$0/g, () => '$&')
    .replace(/\\(\d)/g, (m, d) => `$${d}`);

  function normalizeUrl(text) {
    const u = new URL(String(text).trim());
    u.hash = '';
    return u.href;
  }

  function hostOf(text) {
    let t = String(text || '').trim().toLowerCase();
    if (!t) return '';
    if (!/^[a-z][a-z0-9+.-]*:\/\//.test(t)) t = `http://${t}`;
    try { return new URL(t).hostname.replace(/\.$/, ''); } catch { return ''; }
  }
  const bareHost = (text) => hostOf(text).replace(/^www\./, '');

  /** Regular expression (Chrome/RE2 syntax, which this JS RegExp also understands for normal patterns) for a rule. */
  function regexFor(rule) {
    if (rule.type === 'url') return `^${escapeRe(normalizeUrl(rule.from))}$`;
    if (rule.type === 'wildcard') return `^${String(rule.from).trim().split('*').map(escapeRe).join('(.*)')}$`;
    if (rule.type === 'regex') return String(rule.from);
    if (rule.type === 'domain' && !rule.subdomains) return `^[a-z][a-z0-9+.-]*://(?:www\\.)?${escapeRe(bareHost(rule.from))}(?::[0-9]+)?(?:[/?]|$)`;
    return null;
  }

  /** declarativeNetRequest rule for one of our rules. Higher priority = earlier in the list. */
  function toDnr(rule, priority) {
    const resourceTypes = rule.subFrames ? ['main_frame', 'sub_frame'] : ['main_frame'];
    const condition = { resourceTypes };
    let redirect;
    if (rule.type === 'domain') {
      if (rule.subdomains) condition.requestDomains = [bareHost(rule.from)];
      else condition.regexFilter = regexFor(rule);
      redirect = { transform: { host: hostOf(rule.to) } };
    } else if (rule.type === 'url') {
      condition.regexFilter = regexFor(rule);
      redirect = { url: String(rule.to).trim() };
    } else {
      condition.regexFilter = regexFor(rule);
      redirect = { regexSubstitution: toChromeSub(String(rule.to).trim()) };
    }
    return { id: rule.id, priority, action: { type: 'redirect', redirect }, condition };
  }

  /** Where would `url` go with this rule? Returns null if it does not match. */
  function applyRule(rule, url) {
    let u;
    try { u = new URL(url); } catch { return null; }
    if (rule.type === 'domain') {
      const from = bareHost(rule.from);
      const host = u.hostname.toLowerCase();
      const hit = rule.subdomains ? (host === from || host.endsWith(`.${from}`)) : (host === from || host === `www.${from}`);
      if (!hit) return null;
      u.hostname = hostOf(rule.to);
      return u.href;
    }
    let re;
    try { re = new RegExp(regexFor(rule), 'i'); } catch { return null; }
    const href = u.href.split('#')[0];
    if (!re.test(href)) return null;
    if (rule.type === 'url') return String(rule.to).trim();
    return href.replace(re, toJsSub(String(rule.to).trim()));
  }

  /** First enabled rule (top of the list wins) that matches. */
  function resolve(url, rules) {
    for (const rule of rules) {
      if (rule.enabled === false) continue;
      const result = applyRule(rule, url);
      if (result) return { rule, result };
    }
    return null;
  }

  /** Follow redirects through all rules; detects loops. */
  function chain(url, rules, max = 6) {
    const steps = [];
    const seen = new Set([url.split('#')[0]]);
    let current = url;
    for (let i = 0; i < max; i++) {
      const hit = resolve(current, rules);
      if (!hit) return { steps, loop: false };
      steps.push(hit);
      const key = hit.result.split('#')[0];
      if (seen.has(key)) return { steps, loop: true };
      seen.add(key);
      current = hit.result;
    }
    return { steps, loop: true };
  }

  /** A URL that the rule's source matches, used to check the rule for loops. */
  function sampleSource(rule) {
    try {
      if (rule.type === 'url') return normalizeUrl(rule.from);
      if (rule.type === 'wildcard') return String(rule.from).trim().replace(/\*/g, 'x');
      if (rule.type === 'domain') return `https://${bareHost(rule.from)}/`;
    } catch { return null; }
    return null; // regex: no general way to make a sample
  }

  /** Errors that block saving. `isRegexOk` = result of chrome.declarativeNetRequest.isRegexSupported (if known). */
  function validate(rule, rules = [], isRegexOk = true) {
    const errors = [];
    const from = String(rule.from || '').trim();
    const to = String(rule.to || '').trim();
    if (!from) errors.push('Enter the address to redirect from.');
    if (!to) errors.push('Enter the address to redirect to.');
    if (errors.length) return errors;

    if (rule.type === 'url') {
      try { if (!/^https?:$/.test(new URL(from).protocol)) errors.push('The source must start with http:// or https://.'); } catch { errors.push('The source is not a valid web address.'); }
    }
    if (rule.type === 'wildcard' && !/^(https?|\*):\/\//i.test(from) && !from.startsWith('*')) errors.push('Start the pattern with http://, https:// or *.');
    if (rule.type === 'regex') {
      try { new RegExp(from); } catch (e) { errors.push(`The regular expression is not valid: ${e.message}`); }
      if (!isRegexOk) errors.push('Chrome does not support this regular expression (lookarounds and backreferences are not allowed).');
    }
    if (rule.type === 'domain') {
      if (!bareHost(from) || !/^[a-z0-9.-]+$/.test(bareHost(from))) errors.push('Enter a domain like old-site.com.');
      if (!hostOf(to) || !/^[a-z0-9.-]+$/.test(hostOf(to))) errors.push('Enter the new domain like new-site.com.');
      if (bareHost(from) && bareHost(from) === bareHost(to)) errors.push('The new domain is the same as the old one: this would loop.');
    } else {
      const target = to.replace(/(\$|\\)\d/g, 'x');
      try { if (!/^https?:$/.test(new URL(target).protocol)) errors.push('The target must be an http:// or https:// address.'); } catch { errors.push('The target must be a full address starting with http:// or https://.'); }
    }
    if (errors.length) return errors;

    const others = rules.filter((r) => r.id !== rule.id);
    const key = (r) => `${r.type}|${r.type === 'domain' ? bareHost(r.from) : String(r.from).trim().toLowerCase()}`;
    if (others.some((r) => key(r) === key(rule))) errors.push('A rule for this source already exists.');

    // Loops: the target must not match this rule again, and must not lead back through the other rules.
    const probe = { ...rule, id: rule.id ?? -1, enabled: true };
    if (rule.type === 'regex' && !/(\$|\\)\d/.test(to) && applyRule(probe, to)) errors.push('The target matches this rule again: this would loop.');
    const sample = sampleSource(rule);
    if (sample) {
      const first = applyRule(probe, sample);
      if (first && applyRule(probe, first)) errors.push('The target matches this rule again: this would loop.');
      else if (first) {
        const all = [probe, ...others.filter((r) => r.enabled !== false)];
        if (chain(sample, all).loop) errors.push('This rule and another rule redirect to each other: this would loop.');
      }
    }
    return [...new Set(errors)];
  }

  /** Host permission patterns the rule needs (null = it needs access to all sites). */
  function originsFor(rule) {
    try {
      if (rule.type === 'url') return [`*://${new URL(normalizeUrl(rule.from)).hostname}/*`];
      if (rule.type === 'domain') {
        const host = bareHost(rule.from);
        return rule.subdomains ? [`*://*.${host}/*`] : [`*://${host}/*`, `*://www.${host}/*`];
      }
      if (rule.type === 'wildcard') {
        const m = String(rule.from).trim().match(/^[a-z*]+:\/\/([^/]+)/i);
        if (!m) return null;
        const host = m[1].replace(/:.*$/, '').toLowerCase();
        if (/^[a-z0-9.-]+$/.test(host)) return [`*://${host}/*`];
        if (/^\*\.[a-z0-9.-]+$/.test(host)) return [`*://${host}/*`];
        return null;
      }
    } catch { return null; }
    return null;
  }

  /** Is every pattern covered by the granted origins? */
  function covered(patterns, granted) {
    if (granted.includes('<all_urls>') || granted.includes('*://*/*')) return true;
    if (!patterns) return false;
    return patterns.every((p) => granted.includes(p) || granted.some((g) => {
      const gm = g.match(/^\*:\/\/\*\.([^/]+)\/\*$/);
      const pm = p.match(/^\*:\/\/(?:\*\.)?([^/]+)\/\*$/);
      return gm && pm && (pm[1] === gm[1] || pm[1].endsWith(`.${gm[1]}`));
    }));
  }

  function describe(rule) {
    if (rule.type === 'domain') return { from: `${rule.subdomains ? '*.' : ''}${bareHost(rule.from)}`, to: hostOf(rule.to) };
    return { from: String(rule.from).trim(), to: String(rule.to).trim() };
  }

  (typeof self !== 'undefined' ? self : window).UR = {
    TYPES, regexFor, toDnr, applyRule, resolve, chain, validate, originsFor, covered, describe, hostOf, bareHost,
  };
})();
