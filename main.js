(function () {
  'use strict';

  const { evaluate, format, CalcError } = window.SciCalc;

  const $ = (sel) => document.querySelector(sel);
  const exprEl = $('#expr');
  const lastEl = $('#last');
  const previewEl = $('#preview');
  const degBtn = $('#deg');
  const memBadge = $('#mem');
  const historyEl = $('#history');

  // ---- tiny safe storage -------------------------------------------------
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (_) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* private mode etc. */ }
    },
  };

  // ---- state -------------------------------------------------------------
  let deg = store.get('sci-deg', true) !== false;
  let ans = 0;
  let memory = 0;
  let justEvaluated = false;
  let history = store.get('sci-history', []);
  if (!Array.isArray(history)) history = [];
  history = history
    .filter((h) => h && typeof h.expr === 'string' && typeof h.result === 'string')
    .slice(0, 30);

  // Keys that continue from the previous result instead of starting fresh.
  const CONTINUES = /^\s*(?:[+\-*\/^%!÷×−]|mod\b)/;

  // ---- key layout --------------------------------------------------------
  const ins = (label, text, cls = '', aria = '') => ({ label, ins: text, cls, aria });
  const act = (label, name, cls = '', aria = '') => ({ label, act: name, cls, aria });

  const SCI_KEYS = [
    ins('sin', 'sin('), ins('cos', 'cos('), ins('tan', 'tan('), ins('π', 'π', '', 'pi'), ins('e', 'e', '', 'Euler\u2019s number'),
    ins('sin⁻¹', 'asin(', '', 'arc sine'), ins('cos⁻¹', 'acos(', '', 'arc cosine'), ins('tan⁻¹', 'atan(', '', 'arc tangent'), ins('Ans', 'ans', '', 'previous answer'), ins('mod', ' mod ', '', 'modulo'),
    ins('sinh', 'sinh('), ins('cosh', 'cosh('), ins('tanh', 'tanh('), ins('n!', '!', '', 'factorial'), ins('%', '%', '', 'percent'),
    ins('ln', 'ln(', '', 'natural log'), ins('log', 'log(', '', 'log base 10'), ins('log₂', 'log2(', '', 'log base 2'), ins('√', '√(', '', 'square root'), ins('∛', 'cbrt(', '', 'cube root'),
    ins('x²', '^2', '', 'square'), ins('xʸ', '^', '', 'power'), ins('1/x', '^(-1)', '', 'reciprocal'), ins('eˣ', 'e^(', '', 'e to the power'), ins('10ˣ', '10^(', '', 'ten to the power'),
    ins('|x|', 'abs(', '', 'absolute value'), ins('nCr', 'ncr(', '', 'combinations'), ins('nPr', 'npr(', '', 'permutations'), ins(',', ',', '', 'argument separator'), ins('⌊x⌋', 'floor(', '', 'floor'),
  ];

  const MAIN_KEYS = [
    act('AC', 'clear', 'clear', 'all clear'), act('⌫', 'back', '', 'backspace'), ins('(', '('), ins(')', ')'),
    ins('7', '7'), ins('8', '8'), ins('9', '9'), ins('÷', '÷', 'op', 'divide'),
    ins('4', '4'), ins('5', '5'), ins('6', '6'), ins('×', '×', 'op', 'multiply'),
    ins('1', '1'), ins('2', '2'), ins('3', '3'), ins('−', '−', 'op', 'minus'),
    ins('0', '0'), ins('.', '.', '', 'decimal point'), act('=', 'equals', 'eq', 'equals'), ins('+', '+', 'op', 'plus'),
  ];

  const MEM_KEYS = [
    act('MC', 'mc', '', 'memory clear'), act('MR', 'mr', '', 'memory recall'),
    act('M+', 'mplus', '', 'add to memory'), act('M−', 'mminus', '', 'subtract from memory'),
  ];

  function renderPad(container, keys) {
    for (const k of keys) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = ('key ' + k.cls).trim();
      b.textContent = k.label;
      if (k.ins !== undefined) b.dataset.ins = k.ins;
      if (k.act) b.dataset.act = k.act;
      if (k.aria) b.setAttribute('aria-label', k.aria);
      container.appendChild(b);
    }
  }

  // ---- display helpers ---------------------------------------------------
  function clearError() {
    previewEl.classList.remove('error');
    exprEl.removeAttribute('aria-invalid');
  }

  function showError(err) {
    previewEl.textContent = err instanceof CalcError ? err.message : 'Something went wrong';
    previewEl.classList.add('error');
    exprEl.setAttribute('aria-invalid', 'true');
  }

  function updatePreview() {
    clearError();
    const src = exprEl.value.trim();
    if (!src || justEvaluated) { previewEl.textContent = ''; return; }
    try {
      const out = format(evaluate(src, { deg, ans }));
      previewEl.textContent = out === src ? '' : '= ' + out;
    } catch (_) {
      previewEl.textContent = ''; // don't nag while the user is mid-typing
    }
  }

  function renderDeg() {
    degBtn.textContent = deg ? 'DEG' : 'RAD';
    degBtn.setAttribute('aria-pressed', String(deg));
    degBtn.setAttribute('aria-label', deg
      ? 'Angle unit: degrees. Press to switch to radians.'
      : 'Angle unit: radians. Press to switch to degrees.');
  }

  function renderMem() {
    memBadge.hidden = memory === 0;
    memBadge.title = 'Memory: ' + format(memory);
  }

  function renderHistory() {
    historyEl.textContent = '';
    if (!history.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Nothing yet';
      historyEl.appendChild(li);
      return;
    }
    history.forEach((item, i) => {
      const li = document.createElement('li');
      const e = document.createElement('button');
      e.type = 'button';
      e.className = 'h-expr';
      e.dataset.i = String(i);
      e.dataset.kind = 'expr';
      e.textContent = item.expr;
      e.title = 'Load this expression';
      const r = document.createElement('button');
      r.type = 'button';
      r.className = 'h-res';
      r.dataset.i = String(i);
      r.dataset.kind = 'result';
      r.textContent = '= ' + item.result;
      r.title = 'Insert this result';
      li.append(e, r);
      historyEl.appendChild(li);
    });
  }

  // ---- editing -----------------------------------------------------------
  function insertText(text) {
    if (justEvaluated) {
      if (!CONTINUES.test(text)) exprEl.value = '';
      justEvaluated = false;
    }
    const start = exprEl.selectionStart ?? exprEl.value.length;
    const end = exprEl.selectionEnd ?? start;
    exprEl.setRangeText(text, start, end, 'end');
    exprEl.focus({ preventScroll: true });
    updatePreview();
  }

  function commit() {
    const src = exprEl.value.trim();
    if (!src) return;
    try {
      const value = evaluate(src, { deg, ans });
      const out = format(value);
      ans = value;
      lastEl.textContent = src + ' =';
      exprEl.value = out;
      justEvaluated = true;
      clearError();
      previewEl.textContent = '';
      history.unshift({ expr: src, result: out });
      history = history.slice(0, 30);
      store.set('sci-history', history);
      renderHistory();
    } catch (err) {
      showError(err);
    }
  }

  function memoryAdd(sign) {
    const src = exprEl.value.trim();
    let value;
    try {
      value = src ? evaluate(src, { deg, ans }) : ans;
    } catch (err) {
      showError(err);
      return;
    }
    memory = Number((memory + sign * value).toPrecision(15));
    renderMem();
  }

  const actions = {
    clear() {
      exprEl.value = '';
      lastEl.textContent = '';
      previewEl.textContent = '';
      clearError();
      justEvaluated = false;
      exprEl.focus({ preventScroll: true });
    },
    back() {
      justEvaluated = false;
      const start = exprEl.selectionStart ?? exprEl.value.length;
      const end = exprEl.selectionEnd ?? start;
      if (start !== end) {
        exprEl.setRangeText('', start, end, 'end');
      } else if (start > 0) {
        // delete a whole "sin(", "ans" or " mod " in one go
        const m = /(?:[a-z][a-z0-9]*\(| mod |ans)$/i.exec(exprEl.value.slice(0, start));
        const n = m ? m[0].length : 1;
        exprEl.setRangeText('', start - n, start, 'end');
      }
      exprEl.focus({ preventScroll: true });
      updatePreview();
    },
    equals: commit,
    mc() { memory = 0; renderMem(); },
    mr() { insertText(format(memory)); },
    mplus() { memoryAdd(1); },
    mminus() { memoryAdd(-1); },
  };

  // ---- events ------------------------------------------------------------
  document.querySelector('.calc').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-ins], button[data-act]');
    if (!btn) return;
    if (btn.dataset.act) {
      const fn = actions[btn.dataset.act];
      if (fn) fn();
    } else {
      insertText(btn.dataset.ins);
    }
  });

  exprEl.addEventListener('input', () => {
    justEvaluated = false;
    updatePreview();
  });

  exprEl.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); commit(); return; }
    if (ev.key === 'Escape') { ev.preventDefault(); actions.clear(); return; }
    if (justEvaluated && ev.key.length === 1 && ev.key !== ' ' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      if (!CONTINUES.test(ev.key)) exprEl.value = ''; // typing a digit starts fresh, an operator continues
      justEvaluated = false;
    }
  });

  degBtn.addEventListener('click', () => {
    deg = !deg;
    store.set('sci-deg', deg);
    renderDeg();
    updatePreview();
  });

  historyEl.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-i]');
    if (!btn) return;
    const item = history[Number(btn.dataset.i)];
    if (!item) return;
    if (btn.dataset.kind === 'expr') {
      justEvaluated = false;
      exprEl.value = item.expr;
      exprEl.focus({ preventScroll: true });
      updatePreview();
    } else {
      insertText(item.result);
    }
  });

  $('#clear-history').addEventListener('click', () => {
    history = [];
    store.set('sci-history', history);
    renderHistory();
  });

  // ---- init --------------------------------------------------------------
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (coarse) exprEl.setAttribute('inputmode', 'none'); // keep the phone keyboard out of the way of the keypad

  renderPad($('#sci'), SCI_KEYS);
  renderPad($('#main'), MAIN_KEYS);
  renderPad($('#mem-keys'), MEM_KEYS);
  renderDeg();
  renderMem();
  renderHistory();
  if (!coarse) exprEl.focus({ preventScroll: true });
})();
