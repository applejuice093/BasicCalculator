// Unit tests for calculator.js using Node's built-in test runner.
// Run with: npm test   (or: node --test test/)
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  tokenize,
  evaluate,
  formatResult,
  appendDigit,
  appendOperator,
  appendDecimal,
  backspace,
  isMessage,
  MAX_EXPRESSION_LENGTH,
  DivisionByZeroError,
} = require("../calculator.js");

test("tokenize splits numbers and operators", () => {
  assert.deepEqual(tokenize("12+3*4"), [12, "+", 3, "*", 4]);
});

test("tokenize treats a leading minus as a sign", () => {
  assert.deepEqual(tokenize("-5+3"), [-5, "+", 3]);
  assert.deepEqual(tokenize("2*-3"), [2, "*", -3]);
});

test("evaluate respects operator precedence", () => {
  assert.equal(evaluate("12+3*4"), 24);
  assert.equal(evaluate("20-6/2"), 17);
});

test("evaluate is left-associative for - and /", () => {
  assert.equal(evaluate("10-2-3"), 5);
  assert.equal(evaluate("8/2/2"), 2);
});

test("numbers with leading zeros are decimal, not octal", () => {
  // eval("010+1") returns 9 because 010 is legacy octal.
  assert.equal(evaluate("010+1"), 11);
  assert.equal(evaluate("08"), 8);
});

test("evaluate rejects malformed expressions", () => {
  for (const bad of ["", "12+", "*3", "1..2", "alert(1)", "2**3"]) {
    assert.throws(() => evaluate(bad), Error, `expected "${bad}" to throw`);
  }
});

test("dividing by zero throws instead of returning Infinity", () => {
  assert.throws(() => evaluate("5/0"), DivisionByZeroError);
  assert.throws(() => evaluate("1+8/0*2"), DivisionByZeroError);
  assert.equal(evaluate("0/5"), 0);
});

test("formatResult hides floating-point noise", () => {
  assert.equal(formatResult(evaluate("10/3")), "3.33333333333");
  assert.equal(formatResult(0.1 + 0.2), "0.3");
  assert.equal(formatResult(evaluate("1/3*3")), "1");
  assert.equal(formatResult(-42), "-42");
});

test("appendDigit builds numbers and restarts after results or errors", () => {
  assert.equal(appendDigit("12", "3"), "123");
  assert.equal(appendDigit("24", "5", true), "5");
  assert.equal(appendDigit("Error", "5"), "5");
  assert.equal(appendDigit("Can't divide by 0", "7"), "7");
});

test("appendOperator blocks invalid operator placement", () => {
  assert.equal(appendOperator("", "+"), "");
  assert.equal(appendOperator("12", "+"), "12+");
  assert.equal(appendOperator("12+", "+"), "12+");
  assert.equal(appendOperator("Error", "*"), "Error");
  assert.equal(appendOperator("-", "+"), "-");
});

test("appendOperator replaces a mistyped trailing operator", () => {
  assert.equal(appendOperator("12+", "*"), "12*");
  assert.equal(appendOperator("2*-", "+"), "2+");
});

test("appendOperator allows negative numbers", () => {
  assert.equal(appendOperator("", "-"), "-");
  assert.equal(appendOperator("2*", "-"), "2*-");
  assert.equal(evaluate("2*-3"), -6);
});

test("backspace removes one character or clears a message", () => {
  assert.equal(backspace("123"), "12");
  assert.equal(backspace("12+"), "12");
  assert.equal(backspace(""), "");
  assert.equal(backspace("Error"), "");
});


test("appendDecimal starts 0. on empty, message or fresh result", () => {
  assert.equal(appendDecimal(""), "0.");
  assert.equal(appendDecimal("Error"), "0.");
  assert.equal(appendDecimal("Can't divide by 0"), "0.");
  assert.equal(appendDecimal("24", true), "0.");
});

test("appendDecimal appends a single dot to the current number", () => {
  assert.equal(appendDecimal("12"), "12.");
  assert.equal(appendDecimal("12."), "12.");
  assert.equal(appendDecimal("12.3"), "12.3");
});

test("appendDecimal starts 0. after an operator", () => {
  assert.equal(appendDecimal("12+"), "12+0.");
  assert.equal(appendDecimal("2*-"), "2*-0.");
});

test("appendDecimal allows a new decimal after the next operator", () => {
  assert.equal(appendDecimal("1.5+2"), "1.5+2.");
  assert.equal(appendDecimal("1.5+2."), "1.5+2.");
});

test("max expression length blocks further digits and operators", () => {
  const full = "1".repeat(MAX_EXPRESSION_LENGTH);
  assert.equal(full.length, 32);
  assert.equal(appendDigit(full, "9"), full);
  assert.equal(appendOperator(full, "+"), full);
  assert.equal(appendDecimal(full), full);
  assert.equal(appendDigit("1".repeat(31), "9").length, 32);
});

test("evaluate handles decimal expressions", () => {
  assert.equal(evaluate("1.5+2.5"), 4);
  assert.equal(formatResult(evaluate("0.1+0.2")), "0.3");
  assert.equal(evaluate("10.5/2"), 5.25);
  assert.equal(evaluate(".5*4"), 2);
});

test("tokenize and evaluate ignore whitespace", () => {
  assert.deepEqual(tokenize(" 12 + 3 "), [12, "+", 3]);
  assert.equal(evaluate("1.5 + 2.5"), 4);
  assert.equal(evaluate("10 - 2 * 3"), 4);
});

test("formatResult rejects non-finite values", () => {
  assert.throws(() => formatResult(NaN), Error);
  assert.throws(() => formatResult(Infinity), Error);
  assert.throws(() => formatResult(-Infinity), Error);
});

test("formatResult expands exponential notation to plain decimals", () => {
  assert.equal(formatResult(evaluate("1/10000000000")), "0.0000000001");
  assert.equal(formatResult(-0.0000001), "-0.0000001");
  assert.equal(formatResult(1e21), "1000000000000000000000");
  assert.equal(formatResult(evaluate("9999999999*999999999999")), "9999999998990000000000");
});

test("negative results and negative operands evaluate correctly", () => {
  assert.equal(evaluate("-5+3"), -2);
  assert.equal(evaluate("-2*-3"), 6);
  assert.equal(evaluate("3--2"), 5); // subtracting -2
  assert.equal(formatResult(evaluate("1-2.5")), "-1.5");
});

test("chained multiplication and division are evaluated left to right", () => {
  assert.equal(evaluate("100/5/2"), 10);
  assert.equal(evaluate("2*3*4+1"), 25);
  assert.equal(evaluate("7-2*3+8/4"), 3);
});

test("decimal input rules around negative numbers and length limits", () => {
  assert.equal(appendDecimal("-"), "-0.");
  assert.equal(appendDecimal("-1.5"), "-1.5");
  assert.equal(appendDecimal("2*-3"), "2*-3.");
  // "0." needs two characters, so it is refused when only one slot is left
  const almostFull = "1".repeat(MAX_EXPRESSION_LENGTH - 2) + "+";
  assert.equal(almostFull.length, MAX_EXPRESSION_LENGTH - 1);
  assert.equal(appendDecimal(almostFull), almostFull);
});

test("operator input handles a lone minus and the length limit", () => {
  assert.equal(appendOperator("-", "-"), "-");
  // The expression is already at the 32-character limit, so the sign is refused
  const full = "1".repeat(MAX_EXPRESSION_LENGTH - 1) + "*";
  assert.equal(full.length, MAX_EXPRESSION_LENGTH);
  assert.equal(appendOperator(full, "-"), full);
  // ...but one character shorter still accepts the negative sign after "*"
  const room = "1".repeat(MAX_EXPRESSION_LENGTH - 2) + "*";
  assert.equal(appendOperator(room, "-"), room + "-");
});

test("isMessage distinguishes expressions from error messages", () => {
  assert.equal(isMessage("12+3.5"), false);
  assert.equal(isMessage("-5*2"), false);
  assert.equal(isMessage(""), false);
  assert.equal(isMessage("Error"), true);
  assert.equal(isMessage("Can't divide by 0"), true);
});

test("formatResult does not turn extremely small non-zero values into zero", () => {
  assert.equal(formatResult(1e-101), "0." + "0".repeat(100) + "1");
  assert.equal(formatResult(-1.5e-110), "-0." + "0".repeat(109) + "15");
  assert.equal(formatResult(1.2345e21), "1234500000000000000000");
  const tiny = evaluate("0.0000000001*0.0000000001");
  assert.equal(Number(formatResult(tiny)), 1e-20);
});

test("tokenize and evaluate reject inputs that are not strings", () => {
  for (const bad of [null, undefined, 12, ["1", "+", "2"], {}]) {
    assert.throws(() => tokenize(bad), TypeError);
    assert.throws(() => evaluate(bad), TypeError);
  }
});

test("operators can continue a calculation from a long result", () => {
  const long = formatResult(1e40);
  assert.ok(long.length > MAX_EXPRESSION_LENGTH);
  assert.equal(appendOperator(long, "+"), long);
  assert.equal(appendOperator(long, "+", true), long + "+");
  assert.equal(appendOperator("Error", "+", true), "Error");
  assert.equal(appendDecimal(long, false), long);
});

test("long results allow digits, decimals and further operators afterwards", () => {
  const { editContinuedResult } = require("../calculator.js");
  const long = formatResult(1e40);
  let text = appendOperator(long, "*", true);
  text = editContinuedResult(text, long, s => appendOperator(s, "-"));
  text = editContinuedResult(text, long, s => appendDecimal(s));
  text = editContinuedResult(text, long, s => appendDigit(s, "5"));
  assert.equal(text, long + "*-0.5");

  text = long + "+";
  for (let i = 0; i < 40; i++) {
    text = editContinuedResult(text, long, s => appendDigit(s, "2"));
  }
  assert.equal(text.length, long.length + MAX_EXPRESSION_LENGTH - 1);
  assert.equal(editContinuedResult("12", "", s => appendDigit(s, "3")), "123");
});

test("pasted expressions are normalized and invalid clipboard text is rejected", () => {
  const { normalizePaste } = require("../calculator.js");
  assert.equal(normalizePaste(" 12 × 3 ÷ 2\n"), "12*3/2");
  assert.equal(normalizePaste("−4+"), "-4+");
  assert.equal(normalizePaste("5/0"), "5/0");
  for (const bad of [null, "", "alert(1)", "1..2", "+", "-", "1".repeat(33)]) {
    assert.equal(normalizePaste(bad), null);
  }
});
