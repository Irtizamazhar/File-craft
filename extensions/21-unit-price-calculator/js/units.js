/* Unit Price Calculator: price and quantity parsing + unit price maths. No DOM, no chrome.* calls.
   Used by the popup and injected into pages before content/extract-product.js. Defines self.UnitPrice. */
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

  // ---------------------------------------------------------------- quantities
  // Each unit: regex (without the number), dimension and size in the base unit (g, ml, item).
  const UNITS = [
    { re: String.raw`fl\.?\s?oz`, unit: 'fl oz', dim: 'volume', base: 29.5735 },
    { re: String.raw`mg|milligrams?`, unit: 'mg', dim: 'mass', base: 0.001 },
    { re: String.raw`kg|kgs|kilo(?:gram)?s?|kilogrammes?`, unit: 'kg', dim: 'mass', base: 1000 },
    { re: String.raw`g|gm|gms|gr|grams?|grammes?`, unit: 'g', dim: 'mass', base: 1 },
    { re: String.raw`lbs?|pounds?`, unit: 'lb', dim: 'mass', base: 453.592 },
    { re: String.raw`oz|ounces?`, unit: 'oz', dim: 'mass', base: 28.3495 },
    { re: String.raw`ml|millilit(?:er|re)s?`, unit: 'ml', dim: 'volume', base: 1 },
    { re: String.raw`cl|centilit(?:er|re)s?`, unit: 'cl', dim: 'volume', base: 10 },
    { re: String.raw`dl|decilit(?:er|re)s?`, unit: 'dl', dim: 'volume', base: 100 },
    { re: String.raw`l|ltrs?|lit(?:er|re)s?`, unit: 'L', dim: 'volume', base: 1000 },
    { re: String.raw`gal(?:lon)?s?`, unit: 'gal', dim: 'volume', base: 3785.41 },
    { re: String.raw`pack|pk|pcs?|pieces?|count|ct|units?|items?|tablets?|capsules?|rolls?|sheets?|bags?|pods?|eggs?|bottles?|cans?`, unit: 'pcs', dim: 'count', base: 1 },
  ];
  const UNIT_RE = UNITS.map((u) => `(?:${u.re})`).join('|');
  const unitFor = (written) => {
    const w = String(written).trim();
    return UNITS.find((u) => new RegExp(`^(?:${u.re})$`, 'i').test(w));
  };
  const fmtQty = (n) => String(Math.round(n * 1000) / 1000);
  const MULT = String.raw`\s*[x×*]\s*`;
  const END = String.raw`(?![a-z])`;

  function measure(value, unit, count = 1) {
    const total = value * count * unit.base;
    const label = count > 1 ? `${count} × ${fmtQty(value)} ${unit.unit}` : `${fmtQty(value)} ${unit.unit}`;
    return { dim: unit.dim, base: total, value, unit: unit.unit, count, label, u: unit };
  }

  /**
   * Size in a product title: "5 kg", "500 g", "1.5 L", "330 ml", "6 x 330 ml", "330ml x 6", "12 pack", "pack of 6",
   * "2 lb", "16 oz", "16 fl oz", "dozen". Returns {dim: mass|volume|count, base (g|ml|items), label} or null.
   */
  function parseQuantity(text) {
    const t = ` ${String(text || '').replace(/ /g, ' ')} `;
    let m = t.match(new RegExp(String.raw`(\d+)${MULT}(${NUM})\s*(${UNIT_RE})${END}`, 'i'));
    if (m) {
      const unit = unitFor(m[3]);
      const count = Number(m[1]);
      const value = parseNumber(m[2]);
      if (unit && count > 0 && value > 0) { const q = unit.dim === 'count' ? measure(value * count, unit) : measure(value, unit, count); delete q.u; return q; }
    }
    m = t.match(new RegExp(String.raw`(${NUM})\s*(${UNIT_RE})${MULT}(\d+)(?![\d.,])`, 'i'));
    if (m) {
      const unit = unitFor(m[2]);
      const value = parseNumber(m[1]);
      const count = Number(m[3]);
      if (unit && count > 0 && value > 0) { const q = unit.dim === 'count' ? measure(value * count, unit) : measure(value, unit, count); delete q.u; return q; }
    }
    // Plain measures; remember the first mass/volume and the first count ("12 pack", "pack of 6", "6-pack").
    let main = null;
    let pack = 0;
    const re = new RegExp(String.raw`(${NUM})\s*-?\s*(${UNIT_RE})${END}`, 'gi');
    for (const x of t.matchAll(re)) {
      const unit = unitFor(x[2]);
      const value = parseNumber(x[1]);
      if (!unit || !(value > 0)) continue;
      if (unit.dim === 'count') { if (!pack) pack = value; } else if (!main) main = measure(value, unit);
    }
    const packOf = t.match(/\b(?:pack|box|case|set) of (\d+)\b/i);
    if (packOf && !pack) pack = Number(packOf[1]);
    if (/\bdozen\b/i.test(t) && !pack && !main) pack = 12;
    const strip = (q) => { if (q) delete q.u; return q; };
    if (main && pack > 1 && Number.isInteger(pack)) return strip(measure(main.value, main.u, pack));
    if (main) return strip(main);
    if (pack > 0) return strip(measure(pack, UNITS[UNITS.length - 1]));
    return null;
  }

  // ---------------------------------------------------------------- unit prices
  const PER = {
    mass: { main: 1000, mainLabel: 'kg', small: 100, smallLabel: '100 g', name: 'Weight' },
    volume: { main: 1000, mainLabel: 'L', small: 100, smallLabel: '100 ml', name: 'Volume' },
    count: { main: 1, mainLabel: 'item', small: 0, smallLabel: '', name: 'Count' },
  };

  /** Price per kg / L / item (main) and per 100 g / 100 ml (small). */
  function unitPrice(price, qty) {
    if (!(price >= 0) || !qty || !(qty.base > 0)) return null;
    const per = PER[qty.dim];
    return { main: (price / qty.base) * per.main, small: per.small ? (price / qty.base) * per.small : null, mainLabel: per.mainLabel, smallLabel: per.smallLabel };
  }

  /** Group key for comparisons: same kind of unit and same currency. */
  const groupKey = (item) => `${item.qty && item.qty.dim}|${item.currency || ''}`;

  /**
   * Marks the best value per group (only when a group has 2+ items): returns Map id -> {best, pctMore}.
   */
  function compare(items) {
    const groups = new Map();
    for (const item of items) {
      const up = unitPrice(item.price, item.qty);
      if (!up) continue;
      const key = groupKey(item);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ id: item.id, value: up.main });
    }
    const result = new Map();
    for (const list of groups.values()) {
      if (list.length < 2) { for (const x of list) result.set(x.id, { best: false, pctMore: null, alone: true }); continue; }
      const min = Math.min(...list.map((x) => x.value));
      for (const x of list) {
        const best = x.value === min;
        result.set(x.id, { best, pctMore: best || min === 0 ? 0 : ((x.value - min) / min) * 100, alone: false });
      }
    }
    return result;
  }

  const DIM_ORDER = { mass: 0, volume: 1, count: 2 };
  /** sort: best | price | name | newest */
  function sortItems(items, sort) {
    const list = [...items];
    const up = (i) => { const u = unitPrice(i.price, i.qty); return u ? u.main : Infinity; };
    if (sort === 'price') list.sort((a, b) => a.price - b.price);
    else if (sort === 'name') list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    else if (sort === 'newest') list.sort((a, b) => (b.added || 0) - (a.added || 0));
    else {
      // Kind of unit, then the groups that have something to compare (more items) first, then cheapest per unit.
      const size = new Map();
      for (const i of list) size.set(groupKey(i), (size.get(groupKey(i)) || 0) + 1);
      list.sort((a, b) => (DIM_ORDER[a.qty && a.qty.dim] ?? 9) - (DIM_ORDER[b.qty && b.qty.dim] ?? 9)
        || size.get(groupKey(b)) - size.get(groupKey(a))
        || String(a.currency || '').localeCompare(String(b.currency || '')) || up(a) - up(b));
    }
    return list;
  }

  /** "Rs 2,450.00", "$4.99", "€6.49" (2 decimals; 4 significant decimals for tiny unit prices). */
  function formatMoney(amount, currency) {
    if (!Number.isFinite(amount)) return '–';
    const digits = amount !== 0 && Math.abs(amount) < 0.1 ? 4 : 2;
    const num = amount.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    if (!currency) return num;
    return /^[A-Za-z]{2,}$/.test(currency) ? `${currency} ${num}` : `${currency}${num}`;
  }

  root.UnitPrice = { parseNumber, parsePrice, currencyLabel, parseQuantity, unitPrice, compare, sortItems, formatMoney, groupKey, PER };
})(typeof self !== 'undefined' ? self : globalThis);
