/* Price Tracker: price parsing and extraction shared by the page detector, the offscreen parser and the popup.
   Works on a live page (content script) or a DOMParser document (offscreen). No chrome.* calls. Defines self.PriceTools. */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- numbers
  /** "2,450" -> 2450, "6,49" -> 6.49, "1.234,56" -> 1234.56, "1 234,5" -> 1234.5, "1'234.50" -> 1234.5 */
  function parseNumber(token) {
    let s = String(token || '').replace(/[\s  ']/g, '');
    if (!/\d/.test(s)) return NaN;
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastDot >= 0 && lastComma >= 0) {
      const dec = lastDot > lastComma ? '.' : ',';
      const thousands = dec === '.' ? ',' : '.';
      s = s.split(thousands).join('').replace(dec, '.');
    } else if (lastDot >= 0 || lastComma >= 0) {
      const sep = lastDot >= 0 ? '.' : ',';
      const parts = s.split(sep);
      // One separator followed by exactly 3 digits is a thousands separator ("2,450", "1.234"), unless it starts with 0.
      if (parts.length > 2 || (parts[1].length === 3 && parts[0] !== '0' && parts[0] !== '')) s = parts.join('');
      else s = parts.join('.');
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  // Number with thousands groups separated by spaces/apostrophes, or a plain number with . and , separators.
  const NUM = String.raw`\d{1,3}(?:[   ']\d{3})+(?:[.,]\d{1,2})?(?![\d.,])|\d+(?:[.,]\d+)*`;

  // ---------------------------------------------------------------- prices
  // Written currency -> label shown in the table. Codes of the same currency map to one label so rows compare.
  // Codes need word boundaries ("EUR" must not match "Neurofen"); symbols do not.
  const CURRENCIES = [
    [/US\$|\bUSD\b/, '$'], [/CA?\$|\bCAD\b/, 'CA$'], [/A\$|\bAUD\b/, 'A$'], [/R\$|\bBRL\b/, 'R$'], [/€|\bEUR\b/, '€'],
    [/£|\bGBP\b/, '£'], [/₹|\bINR\b/, '₹'], [/₨|\bPKR\b|\b(?:Rs|RS|rs)\.?(?=[\s\d.]|$)/, 'Rs'], [/\bJPY\b|円/, '¥'],
    [/\bCNY\b|\bRMB\b|元/, 'CN¥'], [/¥/, '¥'], [/\bAED\b|د\.إ/, 'AED'], [/\bSAR\b|﷼/, 'SAR'], [/\bCHF\b/, 'CHF'],
    [/\bSEK\b/, 'SEK'], [/\bNOK\b/, 'NOK'], [/\bDKK\b/, 'DKK'], [/zł|\bPLN\b/, 'zł'], [/₺|\bTRY\b/, '₺'], [/₽|\bRUB\b/, '₽'],
    [/₩|\bKRW\b/, '₩'], [/₱|\bPHP\b/, '₱'], [/₦|\bNGN\b/, '₦'], [/৳|\bBDT\b/, '৳'], [/\bLKR\b/, 'LKR'], [/\bZAR\b/, 'ZAR'],
    [/\bMXN\b/, 'MX$'], [/\$/, '$'],
  ];

  /** Currency label for a code or symbol ("USD" -> "$", "Rs." -> "Rs"); '' when none is found. */
  function currencyLabel(text) {
    const t = String(text || '');
    for (const [re, label] of CURRENCIES) if (re.test(t)) return label;
    return '';
  }

  /** "Rs 2,450" -> {amount: 2450, currency: 'Rs'}; null when there is no number. */
  function parsePrice(text) {
    const t = String(text == null ? '' : text).trim();
    if (!t) return null;
    const m = t.match(new RegExp(NUM));
    if (!m) return null;
    const amount = parseNumber(m[0]);
    if (!Number.isFinite(amount) || amount < 0) return null;
    return { amount, currency: currencyLabel(t) };
  }

  // ---------------------------------------------------------------- page extraction
  const clean = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  /** Machine-readable price ("49.99") -> number; falls back to the loose parser ("1.234,56"). */
  const machine = (v) => {
    const s = clean(v);
    if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
    const p = parsePrice(s);
    return p ? p.amount : NaN;
  };
  const OLD = /(^|[\s_-])(old|was|strike|striked|crossed|compare|compared|before|original|rrp|msrp)(?=[\s_-]|price|$)/i;
  const className = (n) => (n.className && typeof n.className === 'object' ? n.className.baseVal : n.className) || '';

  /** Crossed-out / "was" prices are not the current price. `live` pages can also use computed styles. */
  function isStruck(el, live) {
    if (el.closest('s, del, strike')) return true;
    for (let n = el, i = 0; n && i < 2; n = n.parentElement, i++) {
      if (OLD.test(`${className(n)} ${n.id || ''}`)) return true;
      if (live && /line-through/.test(getComputedStyle(n).textDecorationLine)) return true;
    }
    return false;
  }
  function isVisible(el) {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return false;
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none';
  }

  function fromJsonLd(doc) {
    const found = [];
    const visit = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > 10) return;
      if (Array.isArray(node)) { node.forEach((n) => visit(n, depth + 1)); return; }
      const types = [].concat(node['@type'] || []).map(String);
      if (types.some((t) => /^(Product|ProductGroup|IndividualProduct|ProductModel|Offer)$/i.test(t))) found.push(node);
      for (const key of ['@graph', 'mainEntity', 'hasVariant']) if (node[key]) visit(node[key], depth + 1);
    };
    for (const s of doc.querySelectorAll('script[type="application/ld+json" i]')) {
      try { visit(JSON.parse(s.textContent), 0); } catch { /* ignore invalid JSON-LD */ }
    }
    for (const p of found) {
      const offers = /Offer$/i.test(String([].concat(p['@type'] || [])[0])) ? [p] : [].concat(p.offers || []);
      for (const o of offers) {
        if (!o || typeof o !== 'object') continue;
        const spec = [].concat(o.priceSpecification || [])[0] || {};
        const amount = machine(o.price ?? o.lowPrice ?? spec.price);
        const cur = o.priceCurrency || spec.priceCurrency || '';
        if (Number.isFinite(amount) && amount > 0) return { price: amount, currency: currencyLabel(cur) || clean(cur), method: 'jsonld', name: clean(p.name) };
      }
    }
    return null;
  }

  function fromMicrodata(doc) {
    const el = doc.querySelector('[itemprop="price"]');
    if (!el) return null;
    const amount = machine(el.getAttribute('content') || el.textContent);
    const curEl = doc.querySelector('[itemprop="priceCurrency"]');
    const cur = curEl ? (curEl.getAttribute('content') || curEl.textContent) : '';
    return Number.isFinite(amount) && amount > 0 ? { price: amount, currency: currencyLabel(cur) || currencyLabel(el.textContent) || clean(cur), method: 'microdata' } : null;
  }

  function fromMeta(doc) {
    const meta = (p) => doc.querySelector(`meta[property="${p}"], meta[name="${p}"]`);
    const el = meta('product:price:amount') || meta('og:price:amount');
    if (!el) return null;
    const amount = machine(el.getAttribute('content'));
    const curEl = meta('product:price:currency') || meta('og:price:currency');
    const cur = curEl ? curEl.getAttribute('content') : '';
    return Number.isFinite(amount) && amount > 0 ? { price: amount, currency: currencyLabel(cur) || clean(cur), method: 'meta' } : null;
  }

  function fromSelector(doc, selector) {
    if (!selector) return null;
    let el = null;
    try { el = doc.querySelector(selector); } catch { return null; }
    if (!el) return null;
    const text = clean(el.getAttribute('content') || el.textContent).slice(0, 80);
    const p = parsePrice(text);
    return p && p.amount > 0 ? { price: p.amount, currency: p.currency, method: 'selector', text } : null;
  }

  function fromVisible(doc, live) {
    const all = Array.from(doc.querySelectorAll('[class*="price" i], [id*="price" i], [data-price]'))
      .filter((el) => (!live || isVisible(el)) && !isStruck(el, live));
    const leafs = all.filter((el) => !all.some((o) => o !== el && el.contains(o)))
      .map((el) => ({ el, text: clean(el.textContent) }))
      .filter((c) => c.text && c.text.length <= 40 && parsePrice(c.text));
    if (!leafs.length) return null;
    let best = leafs[0];
    if (live) {
      let size = 0;
      for (const c of leafs) { const s = parseFloat(getComputedStyle(c.el).fontSize) || 0; if (s > size) { size = s; best = c; } }
    }
    const p = parsePrice(best.text);
    return { price: p.amount, currency: p.currency, method: 'visible', text: best.text };
  }

  /**
   * Current price of a product page (live document or DOMParser document).
   * Order: JSON-LD offers -> microdata itemprop=price -> product/og price meta -> visible price text.
   * A price element picked by the user (opts.selector with opts.method 'selector') is tried first.
   */
  function extractPrice(doc, opts = {}) {
    const live = !!opts.live;
    const steps = [() => fromJsonLd(doc), () => fromMicrodata(doc), () => fromMeta(doc), () => fromSelector(doc, opts.selector), () => fromVisible(doc, live)];
    if (opts.method === 'selector' && opts.selector) steps.unshift(() => fromSelector(doc, opts.selector));
    for (const step of steps) {
      const r = step();
      if (r && Number.isFinite(r.price) && r.price > 0) return r;
    }
    return null;
  }

  function pageTitle(doc) {
    const og = doc.querySelector('meta[property="og:title"]');
    const h1 = doc.querySelector('h1');
    return clean((og && og.getAttribute('content')) || (h1 && h1.textContent) || doc.title).slice(0, 200);
  }

  /** "$49.99", "Rs 2,450.00". */
  function formatMoney(amount, currency) {
    if (!Number.isFinite(amount)) return '–';
    const num = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (!currency) return num;
    return /^[A-Za-z]{2,}$/.test(currency) ? `${currency} ${num}` : `${currency}${num}`;
  }

  /** Add a checked price to an item's history (max 200 points) and say whether to notify. */
  function recordPrice(item, price, at, max = 200) {
    const history = [...(item.history || [])];
    const last = history.length ? history[history.length - 1].price : null;
    history.push({ t: at, price });
    while (history.length > max) history.shift();
    const drop = last != null && price < last;
    const target = Number(item.target) > 0 && price <= Number(item.target) && !(last != null && last <= Number(item.target));
    const lowest = Math.min(price, item.lowest ?? Infinity);
    return { history, last, drop, target, lowest };
  }

  /** Percent change between the last two points (null when there is only one). */
  function changePct(history) {
    if (!history || history.length < 2) return null;
    const a = history[history.length - 2].price;
    const b = history[history.length - 1].price;
    return a ? ((b - a) / a) * 100 : null;
  }

  root.PriceTools = { parseNumber, parsePrice, currencyLabel, extractPrice, pageTitle, formatMoney, recordPrice, changePct, isStruck };
})(typeof self !== 'undefined' ? self : globalThis);
