# Scientific Calculator

A scientific calculator in plain HTML, CSS and JavaScript. No dependencies, no build step, and no `eval()`: expressions go through a small recursive-descent parser in `calc.js`.

## Features

- Arithmetic, parentheses, unary minus, implicit multiplication (`2(3+4)`, `2π`, `2sin(30)`)
- Trig and inverse trig, hyperbolic functions, with a DEG/RAD toggle
- `ln`, `log`, `log₂`, `eˣ`, `10ˣ`, `xʸ`, `x²`, `1/x`, `√`, `∛`
- Factorial, percent, `mod`, `nCr`, `nPr`, `abs`, `floor`
- Constants `π`, `e`, and `Ans` (previous result)
- Live result preview while typing, clear error messages
- Memory keys (MC, MR, M+, M−)
- History (last 30, saved in the browser; click to reuse)
- Keyboard input: Enter calculates, Esc clears. A missing `)` at the end is fine
- Light and dark themes, responsive layout

## Run locally

Open `index.html` in a modern browser.

## Run tests

Requires Node.js 18 or newer:

```
npm test
```
