'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate, format, CalcError } = require('../calc.js');

const ev = (src, opts) => format(evaluate(src, opts));

test('arithmetic and precedence', () => {
  assert.equal(ev('2+3*4'), '14');
  assert.equal(ev('(2+3)*4'), '20');
  assert.equal(ev('-2^2'), '-4');
  assert.equal(ev('2^3^2'), '512');
  assert.equal(ev('2^-1'), '0.5');
  assert.equal(ev('2*-3'), '-6');
  assert.equal(ev('2--3'), '5');
  assert.equal(ev('1e3'), '1000');
  assert.equal(ev('0.1+0.2'), '0.3');
  assert.equal(ev('1/3'), '0.333333333333');
  assert.equal(ev('2×3÷4−1'), '0.5');
});

test('implicit multiplication', () => {
  assert.equal(ev('2(3+4)'), '14');
  assert.equal(ev('2pi'), '6.28318530718');
  assert.equal(ev('2π'), '6.28318530718');
  assert.equal(ev('2sin(30)'), '1');
  assert.equal(ev('sin(30)cos(60)'), '0.25');
});

test('trigonometry in degrees and radians', () => {
  assert.equal(ev('sin(30)'), '0.5');
  assert.equal(ev('cos(60)'), '0.5');
  assert.equal(ev('cos(90)'), '0');
  assert.equal(ev('sin(180)'), '0');
  assert.equal(ev('tan(45)'), '1');
  assert.equal(ev('asin(1)'), '90');
  assert.equal(ev('atan(1)'), '45');
  assert.equal(ev('sin(pi/6)', { deg: false }), '0.5');
  assert.equal(ev('acos(1)', { deg: false }), '0');
});

test('logs, roots, powers, constants', () => {
  assert.equal(ev('ln(e)'), '1');
  assert.equal(ev('log(1000)'), '3');
  assert.equal(ev('log2(8)'), '3');
  assert.equal(ev('sqrt(16)'), '4');
  assert.equal(ev('√9'), '3');
  assert.equal(ev('cbrt(27)'), '3');
  assert.equal(ev('2^0.5'), '1.41421356237');
  assert.equal(ev('e'), '2.71828182846');
  assert.equal(ev('abs(-5)'), '5');
  assert.equal(ev('floor(-1.5)'), '-2');
  assert.equal(ev('ceil(1.2)'), '2');
  assert.equal(ev('round(2.5)'), '3');
});

test('factorial, percent, mod, combinatorics', () => {
  assert.equal(ev('5!'), '120');
  assert.equal(ev('0!'), '1');
  assert.equal(ev('10%'), '0.1');
  assert.equal(ev('50%*200'), '100');
  assert.equal(ev('10 mod 3'), '1');
  assert.equal(ev('-7 mod 3'), '2');
  assert.equal(ev('ncr(5,2)'), '10');
  assert.equal(ev('npr(5,2)'), '20');
});

test('ans and unclosed parentheses', () => {
  assert.equal(ev('ans*2', { ans: 21 }), '42');
  assert.equal(ev('sin(30'), '0.5');
});

test('errors are CalcErrors, never crashes', () => {
  const bad = [
    '', '   ', '1/0', '0/0', '5 mod 0', 'sqrt(-1)', 'ln(0)', 'log(-1)', 'asin(2)',
    'tan(90)', '171!', '(-1)!', '2.5!', '2+', '(', '()', '2)', '2 3', 'foo', 'sin()',
    'ncr(5.5,2)', 'ncr(2,5)', 'ncr(5)', '(-8)^(1/3)', '10^400', '2 $ 3',
  ];
  for (const src of bad) {
    assert.throws(() => evaluate(src), CalcError, 'expected CalcError for ' + JSON.stringify(src));
  }
});

test('formatting', () => {
  assert.equal(format(-0), '0');
  assert.equal(format(123456), '123456');
  assert.equal(format(1e15), '1e+15');
  assert.equal(format(1e-10), '1e-10');
  assert.equal(format(evaluate('170!')), '7.25741561531e+306');
});
