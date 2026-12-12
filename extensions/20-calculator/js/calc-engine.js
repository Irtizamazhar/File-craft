/* Editgoo Calculator – expression engine. No eval / new Function: a tokenizer, a Pratt parser and a tree evaluator.
   Supports + − × ÷ ^ ( ) √ ! %, implicit multiplication (2π, 3(4+1), 2√9), sin/cos/tan/asin/acos/atan (deg or rad),
   sinh/cosh/tanh, ln, log, log2, exp, sqrt, cbrt, abs, π, e, Ans and scientific notation (2E3).
   Percent: "x%" is x/100, and "a + b%" / "a − b%" add or subtract b percent of a (like a desk calculator).
   Results are rounded to 12 significant digits for display (0.1 + 0.2 shows 0.3).
   Classic script: defines self.EGCalc (popup and tests). */
(function (root) {
  'use strict';

  class CalcError extends Error {
    constructor(message, pos) { super(message); this.name = 'CalcError'; this.pos = pos; }
  }
  const fail = (message, pos) => { throw new CalcError(message, pos); };

  // ---------------------------------------------------------------- tokenizer
  const FUNCTION_NAMES = ['asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sqrt', 'cbrt', 'log2', 'sin', 'cos', 'tan', 'abs', 'exp', 'log', 'ln'];
  const CONSTANT_NAMES = { pi: Math.PI, 'π': Math.PI, e: Math.E };
  const WORDS = [...FUNCTION_NAMES, 'ans', 'pi', 'π', 'e'].sort((a, b) => b.length - a.length);
  const OPERATORS = { '+': '+', '-': '-', '−': '-', '–': '-', '*': '*', '×': '*', '·': '*', 'x': '*', 'X': '*', '/': '/', '÷': '/', '^': '^', '%': '%', '!': '!', '√': '√', '(': '(', ')': ')' };

  function tokenize(source) {
    const s = String(source ?? '');
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      const rest = s.slice(i);
      const num = /^(\d+\.?\d*|\.\d+)(E[+\-−]?\d+)?/.exec(rest);
      if (num) {
        const text = num[0];
        if (/^\d*\.\d*\./.test(rest)) fail('A number has two decimal points', i);
        tokens.push({ type: 'num', value: parseFloat(text.replace('−', '-')), pos: i, end: i + text.length });
        i += text.length;
        if (s[i] === 'E' && !/^E[+\-−]?\d/.test(s.slice(i))) fail('Add the exponent after E (for example 2E3)', i);
        continue;
      }
      if (ch === '²' || ch === '³') {
        tokens.push({ type: 'op', value: '^', pos: i, end: i }, { type: 'num', value: ch === '²' ? 2 : 3, pos: i, end: i + 1 });
        i++;
        continue;
      }
      if (OPERATORS[ch]) {
        tokens.push({ type: 'op', value: OPERATORS[ch], pos: i, end: i + 1 });
        i++;
        continue;
      }
      const lower = rest.toLowerCase();
      const word = WORDS.find((w) => lower.startsWith(w));
      if (word) {
        const pos = i;
        i += word.length;
        if (word === 'ans') tokens.push({ type: 'ans', pos, end: i });
        else if (word in CONSTANT_NAMES) tokens.push({ type: 'num', value: CONSTANT_NAMES[word], pos, end: i, name: word });
        else tokens.push({ type: 'func', value: word, pos, end: i });
        continue;
      }
      fail(`Unknown symbol “${ch}”`, i);
    }
    return tokens;
  }

  // ---------------------------------------------------------------- parser (Pratt)
  // Binding powers: + − 10, × ÷ 20, implicit multiplication 25 (1/2π = 1/(2π)), unary − and √ 30, ^ 40 (right), ! % 50.
  const BP = { '+': 10, '-': 10, '*': 20, '/': 20, implicit: 25, unary: 30, '^': 40, '!': 50, '%': 50 };

  function parse(source) {
    const tokens = tokenize(source);
    if (!tokens.length) fail('Type an expression');
    let index = 0;
    const peek = () => tokens[index];
    const next = () => tokens[index++];

    const startsOperand = (t) => t && (t.type === 'num' || t.type === 'func' || t.type === 'ans' || (t.type === 'op' && (t.value === '(' || t.value === '√')));

    function closeParen() {
      const t = peek();
      if (!t) return; // missing ")" at the end is closed automatically
      if (t.type === 'op' && t.value === ')') { next(); return; }
      fail('Missing “)”', t.pos);
    }

    function prefix() {
      const t = next();
      if (!t) fail('The expression is incomplete');
      if (t.type === 'num') return { type: 'num', value: t.value };
      if (t.type === 'ans') return { type: 'ans' };
      if (t.type === 'func') {
        const open = next();
        if (!open || open.type !== 'op' || open.value !== '(') fail(`Use brackets after ${t.value}, for example ${t.value}(30)`, t.pos);
        const arg = expression(0);
        closeParen();
        return { type: 'call', name: t.value, arg };
      }
      if (t.value === '(') {
        if (peek()?.type === 'op' && peek().value === ')') fail('Empty brackets', t.pos);
        const inner = expression(0);
        closeParen();
        return inner;
      }
      if (t.value === '-') return { type: 'neg', arg: expression(BP.unary) };
      if (t.value === '+') return expression(BP.unary);
      if (t.value === '√') return { type: 'call', name: 'sqrt', arg: expression(BP.unary) };
      if (t.value === ')') fail('Unexpected “)”', t.pos);
      fail(`“${t.value === '*' ? '×' : t.value === '/' ? '÷' : t.value}” needs a number before it`, t.pos);
    }

    function expression(rbp) {
      let left = prefix();
      for (;;) {
        const t = peek();
        if (!t) break;
        if (t.type === 'op' && t.value === ')') break;
        let bp;
        let implicit = false;
        if (t.type === 'op' && BP[t.value] !== undefined && t.value !== '√') bp = BP[t.value];
        else if (startsOperand(t)) { bp = BP.implicit; implicit = true; }
        else fail(`Unexpected “${t.value}”`, t.pos);
        if (bp <= rbp) break;
        if (implicit) {
          const prev = tokens[index - 1];
          if (t.type === 'num' && prev?.type === 'num' && !t.name && !prev.name) fail('Missing operator between two numbers', t.pos);
          left = { type: 'bin', op: '*', left, right: expression(BP.implicit) };
          continue;
        }
        next();
        if (t.value === '!') left = { type: 'fact', arg: left };
        else if (t.value === '%') left = { type: 'pct', arg: left };
        else if (t.value === '^') left = { type: 'bin', op: '^', left, right: expression(BP['^'] - 1) };
        else left = { type: 'bin', op: t.value, left, right: expression(bp) };
      }
      return left;
    }

    const tree = expression(0);
    if (index < tokens.length) {
      const t = tokens[index];
      fail(t.type === 'op' && t.value === ')' ? 'Unexpected “)”' : `Unexpected “${t.value ?? ''}”`, t.pos);
    }
    return tree;
  }

  // ---------------------------------------------------------------- evaluation
  const snap = (v) => (Math.abs(v) < 1e-15 ? 0 : v);
  const toRad = (x, mode) => (mode === 'deg' ? (x * Math.PI) / 180 : x);
  const fromRad = (x, mode) => (mode === 'deg' ? (x * 180) / Math.PI : x);
  const degReduce = (x) => ((x % 360) + 360) % 360;

  const FUNCS = {
    sin(x, mode) {
      if (mode === 'deg') { const r = degReduce(x); if (r % 90 === 0) return [0, 1, 0, -1][r / 90]; }
      return snap(Math.sin(toRad(x, mode)));
    },
    cos(x, mode) {
      if (mode === 'deg') { const r = degReduce(x); if (r % 90 === 0) return [1, 0, -1, 0][r / 90]; }
      return snap(Math.cos(toRad(x, mode)));
    },
    tan(x, mode) {
      if (mode === 'deg') {
        const r = degReduce(x);
        if (r % 180 === 0) return 0;
        if (r % 180 === 90) fail('tan is undefined at 90° + k·180°');
      }
      const rad = toRad(x, mode);
      if (Math.abs(Math.cos(rad)) < 1e-15) fail('tan is undefined here');
      return snap(Math.tan(rad));
    },
    asin(x, mode) { if (x < -1 || x > 1) fail('asin needs a number from −1 to 1'); return fromRad(Math.asin(x), mode); },
    acos(x, mode) { if (x < -1 || x > 1) fail('acos needs a number from −1 to 1'); return fromRad(Math.acos(x), mode); },
    atan(x, mode) { return fromRad(Math.atan(x), mode); },
    sinh: (x) => Math.sinh(x),
    cosh: (x) => Math.cosh(x),
    tanh: (x) => Math.tanh(x),
    ln(x) { if (x <= 0) fail('ln needs a number above 0'); return Math.log(x); },
    log(x) { if (x <= 0) fail('log needs a number above 0'); return Math.log10(x); },
    log2(x) { if (x <= 0) fail('log2 needs a number above 0'); return Math.log2(x); },
    exp: (x) => Math.exp(x),
    sqrt(x) { if (x < 0) fail('No real square root of a negative number'); return Math.sqrt(x); },
    cbrt: (x) => Math.cbrt(x),
    abs: (x) => Math.abs(x),
  };

  function factorial(n) {
    if (!Number.isInteger(n) || n < 0) fail('Factorial needs a whole number of 0 or more');
    if (n > 170) fail('The result is too large');
    let result = 1;
    for (let i = 2; i <= n; i++) result *= i;
    return result;
  }

  function evalNode(node, ctx) {
    switch (node.type) {
      case 'num': return node.value;
      case 'ans': return Number.isFinite(ctx.ans) ? ctx.ans : 0;
      case 'neg': return -evalNode(node.arg, ctx);
      case 'pct': return evalNode(node.arg, ctx) / 100;
      case 'fact': return factorial(evalNode(node.arg, ctx));
      case 'call': return FUNCS[node.name](evalNode(node.arg, ctx), ctx.mode);
      case 'bin': {
        if ((node.op === '+' || node.op === '-') && node.right.type === 'pct') {
          const base = evalNode(node.left, ctx);
          const part = (base * evalNode(node.right.arg, ctx)) / 100;
          return node.op === '+' ? base + part : base - part;
        }
        const a = evalNode(node.left, ctx);
        const b = evalNode(node.right, ctx);
        switch (node.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': if (b === 0) fail('Cannot divide by zero'); return a / b;
          case '^': {
            const v = Math.pow(a, b);
            if (Number.isNaN(v)) fail('No real result');
            return v;
          }
          default: fail('Unknown operator');
        }
      }
      default: fail('Cannot evaluate this expression');
    }
  }

  /** Evaluates an expression string. ctx: { mode: 'deg' | 'rad', ans: number }. Throws CalcError. */
  function evaluate(source, ctx = {}) {
    const tree = parse(source);
    const value = evalNode(tree, { mode: ctx.mode === 'rad' ? 'rad' : 'deg', ans: ctx.ans });
    if (Number.isNaN(value)) fail('No real result');
    if (!Number.isFinite(value)) fail('The result is too large');
    return value;
  }

  /** Display text with at most 12 significant digits; scientific notation uses "E" so it can be typed back in. */
  function format(value, digits = 12) {
    if (!Number.isFinite(value)) return value > 0 ? '∞' : value < 0 ? '−∞' : 'Error';
    let v = Number(value.toPrecision(digits));
    if (Object.is(v, -0)) v = 0;
    const abs = Math.abs(v);
    if (abs !== 0 && (abs >= 1e15 || abs < 1e-6)) {
      const [mantissa, exp] = v.toExponential(digits - 1).split('e');
      const m = mantissa.includes('.') ? mantissa.replace(/0+$/, '').replace(/\.$/, '') : mantissa;
      return `${m}E${exp.replace('+', '')}`;
    }
    return String(v);
  }

  /** Evaluate + format; returns { ok, value, text, error }. */
  function calculate(source, ctx) {
    try {
      const value = evaluate(source, ctx);
      return { ok: true, value, text: format(value) };
    } catch (err) {
      if (err instanceof CalcError) return { ok: false, error: err.message, pos: err.pos };
      throw err;
    }
  }

  // ---------------------------------------------------------------- percentage calculator
  const percent = {
    /** X% of Y */
    of: (x, y) => (x / 100) * y,
    /** X is what percent of Y */
    whatPercent(x, y) { if (y === 0) fail('Cannot divide by zero'); return (x / y) * 100; },
    /** percentage change from X to Y */
    change(from, to) { if (from === 0) fail('Cannot work out a change from 0'); return ((to - from) / Math.abs(from)) * 100; },
    /** Y plus X percent */
    add: (x, y) => y + (y * x) / 100,
    /** Y minus X percent */
    subtract: (x, y) => y - (y * x) / 100,
  };

  const api = { CalcError, tokenize, parse, evaluate, calculate, format, percent, FUNCTION_NAMES };
  root.EGCalc = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
