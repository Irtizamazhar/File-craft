'use strict';
// Calculator popup: scientific calculator, percentage calculator, unit converter and history.
// State (angle mode, memory, last answer, unit choices) and the last 50 calculations live in chrome.storage.local.
(() => {
  const C = window.EGCalc;
  const U = window.EGUnits;
  const $ = (id) => document.getElementById(id);
  const expr = $('expr');
  const resultEl = $('result');
  const HISTORY_MAX = 50;
  const UNIT_DEFAULTS = {
    length: ['km', 'mi'], mass: ['kg', 'lb'], temperature: ['C', 'F'], volume: ['l', 'gal'], area: ['m2', 'ft2'],
    speed: ['kmh', 'mph'], time: ['h', 'min'], data: ['GB', 'GiB'], pressure: ['bar', 'psi'], energy: ['kcal', 'kJ'],
  };
  const COPY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';

  const state = { mode: 'deg', ans: 0, memory: 0, tab: 'calc', unitCat: 'length', unitFrom: {}, unitTo: {}, unitValue: '1' };
  let history = [];
  let loaded = false; // nothing is saved before the stored state has been read
  let justEvaluated = false; // after "=", a digit starts a new expression and an operator continues from Ans

  const saveState = () => { if (loaded) chrome.storage.local.set({ calc: { ...state } }); };
  const saveHistory = () => chrome.storage.local.set({ history });
  const ctx = () => ({ mode: state.mode, ans: state.ans });
  const pretty = (text) => String(text).replace(/^-/, '−');

  async function copy(text) {
    if (await EG.copy(text)) EG.toast(`Copied ${text}`, 'ok');
    else EG.toast('Could not copy', 'error');
  }

  // ---------------------------------------------------------------- calculator
  function preview() {
    resultEl.className = 'calc-result';
    const text = expr.value.trim();
    if (!text) { resultEl.textContent = ''; return; }
    const r = C.calculate(text, ctx());
    resultEl.textContent = r.ok ? `= ${pretty(r.text)}` : '';
  }

  function equals() {
    const text = expr.value.trim();
    if (!text) return;
    const r = C.calculate(text, ctx());
    if (!r.ok) {
      resultEl.textContent = r.error;
      resultEl.className = 'calc-result error';
      if (Number.isInteger(r.pos)) { expr.focus(); expr.setSelectionRange(r.pos, r.pos + 1); }
      return;
    }
    resultEl.textContent = `= ${pretty(r.text)}`;
    resultEl.className = 'calc-result final';
    state.ans = r.value;
    justEvaluated = true;
    if (!history.length || history[0].expr !== text || history[0].result !== r.text) {
      history.unshift({ expr: text, result: r.text, at: Date.now() });
      history = history.slice(0, HISTORY_MAX);
      saveHistory();
      renderHistory();
    }
    saveState();
  }

  const OPERATOR_START = /^[+−\-×÷*/^%!²]/;

  /** Inserts button text at the caret (or replaces the selection). */
  function insert(text) {
    if (justEvaluated) {
      justEvaluated = false;
      expr.value = OPERATOR_START.test(text) ? 'Ans' : '';
      expr.setSelectionRange(expr.value.length, expr.value.length);
    }
    const start = expr.selectionStart ?? expr.value.length;
    const end = expr.selectionEnd ?? start;
    expr.setRangeText(text, start, end, 'end');
    expr.focus();
    preview();
  }

  /** Backspace: removes a whole function name like "sin(" or "Ans" at once. */
  function back() {
    justEvaluated = false;
    const start = expr.selectionStart ?? expr.value.length;
    const end = expr.selectionEnd ?? start;
    if (start !== end) expr.setRangeText('', start, end, 'end');
    else if (start > 0) {
      const m = /(?:asin|acos|atan|sinh|cosh|tanh|sqrt|cbrt|log2|sin|cos|tan|abs|exp|log|ln)\($|Ans$/i.exec(expr.value.slice(0, start));
      expr.setRangeText('', start - (m ? m[0].length : 1), start, 'end');
    }
    expr.focus();
    preview();
  }

  function clearAll() {
    justEvaluated = false;
    expr.value = '';
    resultEl.textContent = '';
    resultEl.className = 'calc-result';
    expr.focus();
  }

  /** Value for M+ / M−: the current expression, or the last answer when the field is empty. */
  function currentValue() {
    const text = expr.value.trim();
    if (!text) return state.ans || 0;
    const r = C.calculate(text, ctx());
    if (r.ok) return r.value;
    EG.toast(r.error, 'error');
    return null;
  }

  function renderMemory() {
    $('memory-indicator').textContent = state.memory ? `M = ${pretty(C.format(state.memory))}` : '';
  }

  function renderMode() {
    $('mode-deg').setAttribute('aria-pressed', String(state.mode === 'deg'));
    $('mode-rad').setAttribute('aria-pressed', String(state.mode === 'rad'));
  }

  const actions = {
    equals,
    back,
    clear: clearAll,
    mc() { state.memory = 0; renderMemory(); saveState(); },
    mr() {
      const text = pretty(C.format(state.memory));
      insert(state.memory < 0 ? `(${text})` : text);
    },
    mplus() { const v = currentValue(); if (v === null) return; state.memory += v; renderMemory(); saveState(); EG.toast('Added to memory', 'ok', 1200); },
    mminus() { const v = currentValue(); if (v === null) return; state.memory -= v; renderMemory(); saveState(); EG.toast('Subtracted from memory', 'ok', 1200); },
  };

  document.querySelector('.calc-panel').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.insert !== undefined) insert(btn.dataset.insert);
    else if (btn.dataset.action && actions[btn.dataset.action]) actions[btn.dataset.action]();
  });

  // Keyboard: type in the field; Enter or = calculates; * / - are shown as × ÷ −.
  expr.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); equals(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!justEvaluated) return;
    if (e.key.length === 1) {
      justEvaluated = false;
      if (/[+\-*/^%!×÷−]/.test(e.key)) {
        e.preventDefault();
        expr.value = `Ans${e.key}`;
        normalizeTyping();
        expr.setSelectionRange(expr.value.length, expr.value.length);
        preview();
      } else {
        expr.value = '';
      }
    } else if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      justEvaluated = false;
    }
  });

  function normalizeTyping() {
    const value = expr.value;
    const nice = value.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
    if (nice !== value) {
      const pos = expr.selectionStart;
      expr.value = nice;
      expr.setSelectionRange(pos, pos);
    }
  }
  expr.addEventListener('input', () => { justEvaluated = false; normalizeTyping(); preview(); });

  $('mode-deg').addEventListener('click', () => { state.mode = 'deg'; renderMode(); preview(); saveState(); expr.focus(); });
  $('mode-rad').addEventListener('click', () => { state.mode = 'rad'; renderMode(); preview(); saveState(); expr.focus(); });

  // ---------------------------------------------------------------- percentage calculator
  const num = (id) => { const v = $(id).value.trim(); return v === '' ? NaN : Number(v); };
  function showPct(id, compute, label) {
    const el = $(id);
    try {
      const value = compute();
      if (!Number.isFinite(value)) throw new Error('Enter both numbers');
      el.textContent = label(value);
      el.dataset.copy = C.format(value);
      el.classList.remove('err');
    } catch (err) {
      el.textContent = err.message;
      el.classList.add('err');
      delete el.dataset.copy;
    }
  }
  function renderPercent() {
    const P = C.percent;
    const f = (v) => pretty(C.format(v));
    const both = (a, b, fn) => () => (Number.isFinite(a) && Number.isFinite(b) ? fn(a, b) : NaN);
    showPct('p1r', both(num('p1x'), num('p1y'), P.of), (v) => `= ${f(v)}`);
    showPct('p2r', both(num('p2x'), num('p2y'), P.whatPercent), (v) => `= ${f(v)}%`);
    showPct('p3r', both(num('p3x'), num('p3y'), P.change), (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${C.format(Math.abs(v))}% (${v > 0 ? 'increase' : v < 0 ? 'decrease' : 'no change'})`);
    const x = num('p4x');
    showPct('p4add', both(x, num('p4y'), P.add), (v) => `+ ${C.format(x)}% = ${f(v)}`);
    showPct('p4sub', both(x, num('p4y'), P.subtract), (v) => `− ${C.format(x)}% = ${f(v)}`);
  }
  document.querySelector('.pct-panel').addEventListener('input', renderPercent);
  document.querySelector('.pct-panel').addEventListener('click', (e) => {
    const btn = e.target.closest('.pct-result');
    if (btn?.dataset.copy) copy(btn.dataset.copy);
  });

  // ---------------------------------------------------------------- unit converter
  const unitCat = $('unit-cat');
  const unitFrom = $('unit-from');
  const unitTo = $('unit-to');
  const unitValue = $('unit-value');

  unitCat.replaceChildren(...Object.entries(U.CATEGORIES).map(([key, c]) => EG.el('option', { value: key }, c.label)));

  function fillUnits() {
    const cat = U.CATEGORIES[state.unitCat];
    const keys = Object.keys(cat.units);
    const options = () => keys.map((k) => EG.el('option', { value: k }, cat.units[k][0]));
    unitFrom.replaceChildren(...options());
    unitTo.replaceChildren(...options());
    const [defFrom, defTo] = UNIT_DEFAULTS[state.unitCat] || keys;
    unitFrom.value = keys.includes(state.unitFrom[state.unitCat]) ? state.unitFrom[state.unitCat] : defFrom;
    unitTo.value = keys.includes(state.unitTo[state.unitCat]) ? state.unitTo[state.unitCat] : defTo;
  }

  function renderUnits() {
    const cat = U.CATEGORIES[state.unitCat];
    const raw = unitValue.value.trim();
    const value = Number(raw);
    const list = $('unit-all');
    if (raw === '' || !Number.isFinite(value)) {
      $('unit-out').textContent = '–';
      $('unit-formula').textContent = 'Enter a number to convert.';
      list.replaceChildren();
      return;
    }
    const result = U.convert(state.unitCat, value, unitFrom.value, unitTo.value);
    $('unit-out').textContent = pretty(C.format(result));
    $('unit-out').dataset.copy = C.format(result);
    $('unit-formula').textContent = `${pretty(C.format(value))} ${cat.units[unitFrom.value][0]} = ${pretty(C.format(result))} ${cat.units[unitTo.value][0]}`;
    list.replaceChildren(...Object.keys(cat.units).map((k) => EG.el('div', {
      class: `eg-list-item${k === unitTo.value ? ' is-current' : ''}`,
      title: 'Convert to this unit',
      dataset: { unit: k },
    }, EG.el('span', { class: 'eg-truncate' }, cat.units[k][0]), EG.el('b', {}, pretty(C.format(U.convert(state.unitCat, value, unitFrom.value, k)))))));
  }

  function rememberUnits() {
    state.unitFrom[state.unitCat] = unitFrom.value;
    state.unitTo[state.unitCat] = unitTo.value;
    state.unitValue = unitValue.value;
    saveState();
  }

  unitCat.addEventListener('change', () => { state.unitCat = unitCat.value; fillUnits(); renderUnits(); rememberUnits(); });
  unitFrom.addEventListener('change', () => { renderUnits(); rememberUnits(); });
  unitTo.addEventListener('change', () => { renderUnits(); rememberUnits(); });
  unitValue.addEventListener('input', () => { renderUnits(); rememberUnits(); });
  $('unit-swap').addEventListener('click', () => {
    [unitFrom.value, unitTo.value] = [unitTo.value, unitFrom.value];
    renderUnits();
    rememberUnits();
  });
  $('unit-out').addEventListener('click', () => { if ($('unit-out').dataset.copy) copy($('unit-out').dataset.copy); });
  $('unit-all').addEventListener('click', (e) => {
    const row = e.target.closest('[data-unit]');
    if (!row) return;
    unitTo.value = row.dataset.unit;
    renderUnits();
    rememberUnits();
  });

  // ---------------------------------------------------------------- history
  function renderHistory() {
    const list = $('history-list');
    if (!history.length) {
      list.replaceChildren(EG.el('div', { class: 'eg-empty' }, 'No calculations yet. Press = or Enter to add one.'));
      $('history-clear').disabled = true;
      return;
    }
    $('history-clear').disabled = false;
    list.replaceChildren(...history.map((item, i) => {
      const copyBtn = EG.el('button', { class: 'eg-icon-btn', type: 'button', title: 'Copy result', 'aria-label': `Copy result ${item.result}` });
      copyBtn.innerHTML = COPY_SVG; // constant markup, no user data
      copyBtn.addEventListener('click', () => copy(item.result));
      return EG.el('div', { class: 'eg-list-item history-item' },
        EG.el('button', { class: 'history-load', type: 'button', title: 'Use this calculation again', dataset: { index: String(i) } },
          EG.el('span', { class: 'history-expr eg-truncate' }, item.expr),
          EG.el('span', { class: 'history-res eg-truncate' }, `= ${pretty(item.result)}`)),
        copyBtn);
    }));
  }
  $('history-list').addEventListener('click', (e) => {
    const btn = e.target.closest('.history-load');
    if (!btn) return;
    const item = history[Number(btn.dataset.index)];
    if (!item) return;
    showTab('calc');
    justEvaluated = false;
    expr.value = item.expr;
    expr.setSelectionRange(expr.value.length, expr.value.length);
    expr.focus();
    preview();
  });
  $('history-clear').addEventListener('click', () => {
    history = [];
    saveHistory();
    renderHistory();
    EG.toast('History cleared', 'ok');
  });

  // ---------------------------------------------------------------- tabs + start
  const showTab = EG.tabs($('tabs'), (name) => {
    state.tab = name;
    if (name === 'calc') setTimeout(() => expr.focus(), 0);
    saveState();
  });

  chrome.storage.local.get(['calc', 'history']).then((data) => {
    Object.assign(state, data.calc || {});
    state.unitFrom = { ...(state.unitFrom || {}) };
    state.unitTo = { ...(state.unitTo || {}) };
    if (!U.CATEGORIES[state.unitCat]) state.unitCat = 'length';
    history = Array.isArray(data.history) ? data.history.slice(0, HISTORY_MAX) : [];
    renderMode();
    renderMemory();
    renderHistory();
    renderPercent();
    unitCat.value = state.unitCat;
    unitValue.value = state.unitValue ?? '1';
    fillUnits();
    renderUnits();
    loaded = true;
    showTab(['calc', 'percent', 'units', 'history'].includes(state.tab) ? state.tab : 'calc');
    expr.focus();
  });
})();
