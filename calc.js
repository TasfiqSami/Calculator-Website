/*
 * Scientific calculator engine.
 * A small recursive-descent parser: no eval(), no Function().
 * Works in the browser (window.SciCalc) and in Node (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SciCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class CalcError extends Error {
    constructor(message) {
      super(message);
      this.name = 'CalcError';
    }
  }

  const CONSTANTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };
  const NUMBER_RE = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i;

  function tokenize(src) {
    const s = String(src)
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/[−–]/g, '-')
      .replace(/π/g, ' pi ')
      .replace(/√/g, ' sqrt ')
      .replace(/∛/g, ' cbrt ');
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      const rest = s.slice(i);
      let m = NUMBER_RE.exec(rest);
      if (m) {
        tokens.push({ t: 'num', v: parseFloat(m[0]) });
        i += m[0].length;
        continue;
      }
      if (/[a-z]/i.test(ch)) {
        m = /^[a-z]+/i.exec(rest);
        let name = m[0].toLowerCase();
        i += m[0].length;
        if (name === 'log' && s[i] === '2') { name = 'log2'; i++; }
        tokens.push({ t: 'id', v: name });
        continue;
      }
      if ('+-*/^!%(),'.includes(ch)) {
        tokens.push({ t: 'op', v: ch });
        i++;
        continue;
      }
      throw new CalcError('Unexpected "' + ch + '"');
    }
    tokens.push({ t: 'end' });
    return tokens;
  }

  function evaluate(src, opts) {
    const deg = !opts || opts.deg !== false;
    const ans = opts && Number.isFinite(opts.ans) ? opts.ans : 0;

    const toRad = (x) => (deg ? (x * Math.PI) / 180 : x);
    const fromRad = (x) => (deg ? (x * 180) / Math.PI : x);
    const snap = (x) => (Math.abs(x) < 1e-14 ? 0 : x);
    const whole = (x, what) => {
      if (!Number.isInteger(x)) throw new CalcError(what + ' needs whole numbers');
      return x;
    };
    const fact = (n) => {
      whole(n, 'Factorial');
      if (n < 0 || n > 170) throw new CalcError('Factorial out of range');
      let r = 1;
      for (let k = 2; k <= n; k++) r *= k;
      return r;
    };
    const needPositive = (x, name) => {
      if (x <= 0) throw new CalcError(name + ' needs a positive number');
      return x;
    };
    const unit = (x, name) => {
      if (x < -1 || x > 1) throw new CalcError(name + ' needs a value from -1 to 1');
      return x;
    };
    const choose = (n, r) => {
      whole(n, 'nCr'); whole(r, 'nCr');
      if (r < 0 || r > n) throw new CalcError('nCr needs 0 ≤ r ≤ n');
      const k = Math.min(r, n - r);
      let out = 1;
      for (let j = 1; j <= k; j++) out = (out * (n - k + j)) / j;
      return Math.round(out);
    };
    const permute = (n, r) => {
      whole(n, 'nPr'); whole(r, 'nPr');
      if (r < 0 || r > n) throw new CalcError('nPr needs 0 ≤ r ≤ n');
      let out = 1;
      for (let j = n - r + 1; j <= n; j++) out *= j;
      return out;
    };

    // name -> [argument count, implementation]
    const FUNCS = {
      sin: [1, (x) => snap(Math.sin(toRad(x)))],
      cos: [1, (x) => snap(Math.cos(toRad(x)))],
      tan: [1, (x) => {
        const r = Math.tan(toRad(x));
        if (Math.abs(r) > 1e14) throw new CalcError('Math error');
        return snap(r);
      }],
      asin: [1, (x) => fromRad(Math.asin(unit(x, 'asin')))],
      acos: [1, (x) => fromRad(Math.acos(unit(x, 'acos')))],
      atan: [1, (x) => fromRad(Math.atan(x))],
      sinh: [1, Math.sinh],
      cosh: [1, Math.cosh],
      tanh: [1, Math.tanh],
      ln: [1, (x) => Math.log(needPositive(x, 'ln'))],
      log: [1, (x) => Math.log10(needPositive(x, 'log'))],
      log2: [1, (x) => Math.log2(needPositive(x, 'log2'))],
      exp: [1, Math.exp],
      sqrt: [1, (x) => {
        if (x < 0) throw new CalcError('Square root of a negative number');
        return Math.sqrt(x);
      }],
      cbrt: [1, Math.cbrt],
      abs: [1, Math.abs],
      floor: [1, Math.floor],
      ceil: [1, Math.ceil],
      round: [1, Math.round],
      fact: [1, fact],
      ncr: [2, choose],
      npr: [2, permute],
    };

    const tokens = tokenize(src);
    if (tokens.length === 1) throw new CalcError('Empty expression');
    let pos = 0;

    const peek = () => tokens[pos];
    const isOp = (v) => tokens[pos].t === 'op' && tokens[pos].v === v;
    const closeParen = () => {
      if (isOp(')')) pos++;
      else if (peek().t !== 'end') throw new CalcError('Syntax error'); // missing ")" at the end is tolerated
    };
    const guard = (r) => {
      if (!Number.isFinite(r)) throw new CalcError('Math error');
      return r;
    };

    // expr    := term (('+' | '-') term)*
    function parseExpr() {
      let left = parseTerm();
      for (;;) {
        if (isOp('+')) { pos++; left += parseTerm(); }
        else if (isOp('-')) { pos++; left -= parseTerm(); }
        else return left;
      }
    }

    function startsOperand() {
      const tk = tokens[pos];
      if (tk.t === 'num') return tokens[pos - 1].t !== 'num'; // "2 3" is an error, "2pi" is fine
      if (tk.t === 'id') return tk.v !== 'mod';
      return tk.t === 'op' && tk.v === '(';
    }

    // term := unary (('*' | '/' | 'mod' | implicit) unary)*
    function parseTerm() {
      let left = parseUnary();
      for (;;) {
        if (isOp('*')) { pos++; left *= parseUnary(); }
        else if (isOp('/')) {
          pos++;
          const d = parseUnary();
          if (d === 0) throw new CalcError('Cannot divide by zero');
          left /= d;
        } else if (peek().t === 'id' && peek().v === 'mod') {
          pos++;
          const d = parseUnary();
          if (d === 0) throw new CalcError('Cannot divide by zero');
          left = left - d * Math.floor(left / d);
        } else if (startsOperand()) {
          left *= parsePower();
        } else return left;
      }
    }

    // unary := ('-' | '+') unary | power      (so -2^2 = -4)
    function parseUnary() {
      if (isOp('-')) { pos++; return -parseUnary(); }
      if (isOp('+')) { pos++; return parseUnary(); }
      return parsePower();
    }

    // power := postfix ('^' unary)?           (right associative, 2^-1 works)
    function parsePower() {
      const base = parsePostfix();
      if (isOp('^')) {
        pos++;
        return guard(Math.pow(base, parseUnary()));
      }
      return base;
    }

    // postfix := primary ('!' | '%')*
    function parsePostfix() {
      let v = parsePrimary();
      for (;;) {
        if (isOp('!')) { pos++; v = fact(v); }
        else if (isOp('%')) { pos++; v /= 100; }
        else return v;
      }
    }

    function parsePrimary() {
      const tk = tokens[pos++];
      if (tk.t === 'num') return tk.v;
      if (tk.t === 'op' && tk.v === '(') {
        const v = parseExpr();
        closeParen();
        return v;
      }
      if (tk.t === 'id') {
        if (tk.v === 'ans') return ans;
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, tk.v)) return CONSTANTS[tk.v];
        if (!Object.prototype.hasOwnProperty.call(FUNCS, tk.v)) throw new CalcError('Unknown name "' + tk.v + '"');
        const [arity, fn] = FUNCS[tk.v];
        let args;
        if (isOp('(')) {
          pos++;
          args = [];
          if (!isOp(')') && peek().t !== 'end') {
            args.push(parseExpr());
            while (isOp(',')) { pos++; args.push(parseExpr()); }
          }
          closeParen();
        } else {
          args = [parseUnary()]; // "sqrt 9", "√9"
        }
        if (args.length !== arity) {
          throw new CalcError(tk.v + ' needs ' + arity + ' argument' + (arity > 1 ? 's' : ''));
        }
        return guard(fn(...args));
      }
      throw new CalcError('Syntax error');
    }

    const result = parseExpr();
    if (peek().t !== 'end') throw new CalcError('Syntax error');
    return guard(result);
  }

  // 12 significant digits hides binary float noise (0.1 + 0.2 -> 0.3).
  function format(n) {
    if (Object.is(n, -0)) n = 0;
    const r = Number(n.toPrecision(12));
    const a = Math.abs(r);
    if (a !== 0 && (a >= 1e15 || a < 1e-9)) return r.toExponential();
    return String(r);
  }

  return { evaluate, format, tokenize, CalcError };
});
