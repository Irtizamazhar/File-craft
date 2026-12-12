/* Injected on demand (activeTab) right after js/units.js. Reads product name, price and size from the current page.
   Read-only. One expression (safe to inject again); its value is returned to the popup.
   Order: JSON-LD Product offers -> microdata itemprop=price -> product:price:amount / og:price:amount meta -> visible
   price text. On list pages it also returns every product card (an element with one price and a title). */
(() => {
  const U = self.UnitPrice;
  const clean = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  /** Machine-readable price ("49.99", "1234.5") -> number; falls back to the loose parser. */
  const machine = (v) => {
    const s = clean(v);
    if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
    const p = U.parsePrice(s);
    return p ? p.amount : NaN;
  };
  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return false;
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) !== 0;
  };
  const OLD = /(^|[\s_-])(old|was|strike|striked|crossed|compare|compared|before|original|rrp|msrp)(?=[\s_-]|price|$)/i;
  const isStruck = (el) => {
    if (el.closest('s, del, strike')) return true;
    for (let n = el, i = 0; n && i < 2; n = n.parentElement, i++) {
      if (OLD.test(`${n.className && n.className.baseVal !== undefined ? n.className.baseVal : n.className || ''} ${n.id || ''}`)) return true;
      if (/line-through/.test(getComputedStyle(n).textDecorationLine)) return true;
    }
    return false;
  };

  // ---------------------------------------------------------------- JSON-LD
  const products = [];
  const visit = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 10) return;
    if (Array.isArray(node)) { node.forEach((n) => visit(n, depth + 1)); return; }
    const types = [].concat(node['@type'] || []).map(String);
    if (types.some((t) => /^(Product|ProductGroup|IndividualProduct|ProductModel|Offer)$/i.test(t))) products.push(node);
    for (const key of ['@graph', 'itemListElement', 'item', 'mainEntity', 'hasVariant']) if (node[key]) visit(node[key], depth + 1);
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json" i]')) {
    try { visit(JSON.parse(s.textContent), 0); } catch { /* invalid JSON-LD is ignored */ }
  }
  const offerOf = (p) => {
    const offers = /Offer$/i.test([].concat(p['@type'] || [])[0] || '') ? [p] : [].concat(p.offers || []);
    for (const o of offers) {
      if (!o || typeof o !== 'object') continue;
      const spec = [].concat(o.priceSpecification || [])[0] || {};
      const raw = o.price ?? o.lowPrice ?? spec.price;
      const amount = machine(raw);
      if (Number.isFinite(amount) && amount > 0) return { amount, currency: U.currencyLabel(o.priceCurrency || spec.priceCurrency || '') || clean(o.priceCurrency || spec.priceCurrency) };
    }
    return null;
  };
  const weightOf = (p) => {
    const w = p.weight || p.size;
    if (!w) return '';
    if (typeof w === 'string') return w;
    const codes = { KGM: 'kg', GRM: 'g', LTR: 'L', MLT: 'ml', LBR: 'lb', ONZ: 'oz', CLT: 'cl' };
    return w.value ? `${w.value} ${w.unitText || codes[w.unitCode] || w.unitCode || ''}` : '';
  };

  let single = null;
  const ldProduct = products.find((p) => offerOf(p));
  if (ldProduct) single = { ...offerOf(ldProduct), source: 'jsonld', ldName: clean(ldProduct.name), ldSize: weightOf(ldProduct) };

  // ---------------------------------------------------------------- microdata + meta
  if (!single) {
    const el = document.querySelector('[itemprop="price"]');
    if (el) {
      const amount = machine(el.getAttribute('content') || el.textContent);
      const curEl = document.querySelector('[itemprop="priceCurrency"]');
      const cur = curEl ? (curEl.getAttribute('content') || curEl.textContent) : '';
      if (Number.isFinite(amount) && amount > 0) single = { amount, currency: U.currencyLabel(cur) || U.currencyLabel(el.textContent) || clean(cur), source: 'microdata' };
    }
  }
  if (!single) {
    const meta = (p) => document.querySelector(`meta[property="${p}"], meta[name="${p}"]`);
    const amountEl = meta('product:price:amount') || meta('og:price:amount');
    if (amountEl) {
      const amount = machine(amountEl.getAttribute('content'));
      const curEl = meta('product:price:currency') || meta('og:price:currency');
      const cur = curEl ? curEl.getAttribute('content') : '';
      if (Number.isFinite(amount) && amount > 0) single = { amount, currency: U.currencyLabel(cur) || clean(cur), source: 'meta' };
    }
  }

  // ---------------------------------------------------------------- visible prices
  const candidates = Array.from(document.querySelectorAll('[class*="price" i], [id*="price" i], [itemprop="price"], [data-price]'))
    .filter((el) => isVisible(el) && !isStruck(el));
  const leafs = candidates.filter((el) => !candidates.some((other) => other !== el && el.contains(other)))
    .map((el) => ({ el, text: clean(el.textContent).slice(0, 60) }))
    .filter((c) => c.text && c.text.length <= 40 && U.parsePrice(c.text));
  if (!single && leafs.length) {
    let best = leafs[0];
    let bestSize = 0;
    for (const c of leafs) {
      const size = parseFloat(getComputedStyle(c.el).fontSize) || 0;
      if (size > bestSize) { best = c; bestSize = size; }
    }
    const p = U.parsePrice(best.text);
    single = { amount: p.amount, currency: p.currency, priceText: best.text, source: 'visible' };
  }

  // ---------------------------------------------------------------- name + size
  const h1 = Array.from(document.querySelectorAll('h1')).find(isVisible);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  const names = [h1 && clean(h1.textContent), single && single.ldName, ogTitle && clean(ogTitle.getAttribute('content')), clean(document.title)].filter(Boolean);
  if (single) {
    single.name = names[0] || '';
    const sizeSources = [...names, single.ldSize].filter(Boolean);
    for (const text of sizeSources) {
      const q = U.parseQuantity(text);
      if (q) { single.sizeText = q.label; break; }
    }
  }

  // ---------------------------------------------------------------- product cards (list pages)
  const cards = [];
  const seen = new Set();
  const TITLE_SEL = 'h1, h2, h3, h4, h5, h6, [class*="title" i], [class*="name" i], [itemprop="name"]';
  for (const c of leafs) {
    let node = c.el.parentElement;
    let card = null;
    for (let i = 0; i < 6 && node && node !== document.body; i++, node = node.parentElement) {
      if (leafs.filter((o) => node.contains(o.el)).length > 1) break; // reached a container of several products
      const titleEl = Array.from(node.querySelectorAll(TITLE_SEL)).find((t) => !t.contains(c.el) && clean(t.textContent));
      if (titleEl) { card = { node, titleEl }; break; }
    }
    if (!card || seen.has(card.node)) continue;
    seen.add(card.node);
    const p = U.parsePrice(c.text);
    const name = clean(card.titleEl.textContent).slice(0, 200);
    const q = U.parseQuantity(name);
    cards.push({ name, amount: p.amount, currency: p.currency, priceText: c.text, sizeText: q ? q.label : '' });
  }

  return { url: location.href, pageTitle: clean(document.title), single, cards };
})();
