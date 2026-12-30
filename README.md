# BasicCalculator

A small calculator that runs in the browser, written in plain HTML, CSS and
JavaScript with no frameworks and no build step.

## Features

- Addition, subtraction, multiplication and division with normal operator
  precedence (`12+3*4` = `24`)
- Decimal numbers via the **.** key (`1.5+2.5`, `0.1+0.2`)
- Negative numbers (`-5+3`, `2*-3`)
- Expressions are capped at **32 characters** so the display cannot grow forever.
  Continuing from a calculated result gives the next part of the expression
  its own 32-character allowance
- **C** clears the display and **⌫** deletes the last character. After an error,
  **⌫** restores the previous expression so you can correct it
- Copy the display or paste an expression with the usual keyboard shortcuts
  (pasted `×`, `÷` and `−` are converted to `*`, `/` and `-`)
- Keyboard support: `0`-`9`, `.` (including NumpadDecimal), `+ - * /`,
  `Enter` or `=` to calculate, `Backspace` to delete, `Escape` or `Delete` to clear
- Friendly errors: `Can't divide by 0` and `Error` for incomplete expressions
- Results are rounded so `10/3` shows `3.33333333333`, not
  `3.3333333333333335`
- Very large or very small results are shown as plain decimals
  (`1/10000000000` shows `0.0000000001`, not `1e-10`)
- Scales down on small phone screens
- Keypad buttons use `type="button"` and visible `:focus-visible` outlines

## Run it

There is nothing to install. Either:

- open `index.html` directly in a browser, or
- serve the folder locally:

  ```bash
  npm start
  # runs: python3 -m http.server 8000
  # then visit http://localhost:8000
  ```

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page layout: display, number keys, decimal key and operator keys |
| `Calc.css` | Styling, focus outlines and the small-screen layout |
| `calculator.js` | Pure calculation logic (parsing, evaluating, input rules). No DOM code, so it can be tested in Node |
| `Calc.js` | Connects the buttons and keyboard to `calculator.js` and updates the display |
| `test/calculator.test.js` | Unit tests for `calculator.js` (32 tests) |
| `LICENSE` | MIT License |

## How it works

`calculator.js` never uses `eval()`. It splits the expression into numbers
and operators (`tokenize`), then evaluates it in two passes: first `*` and
`/`, then `+` and `-` from left to right. This means only arithmetic is
accepted, and numbers like `010` are read as ten (`eval()` would have read
them as the octal number 8).

`appendDecimal` starts a fresh number with `0.` and refuses a second `.`
inside the same number segment (after the last operator).

## Tests

The tests use Node's built-in test runner, so no packages are needed
(Node.js 18 or newer):

```bash
npm test
```

All **32** tests should pass.

To run the file directly: `node --test test/calculator.test.js`.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `0` - `9` | Enter a digit |
| `.` | Enter a decimal point (once per number) |
| `+` `-` `*` `/` | Enter an operator (`-` can also start a negative number) |
| `Enter` or `=` | Calculate the result. `Enter` activates the focused keypad button when you navigated to it with the keyboard |
| `Backspace` | Delete the last character; after an error, restore the expression |
| `Ctrl`/`Cmd` + `C` | Copy the display |
| `Ctrl`/`Cmd` + `V` | Replace the display with a pasted arithmetic expression |
| `Escape` or `Delete` | Clear the display |

## License

[MIT](LICENSE)
