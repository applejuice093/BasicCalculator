/************************************************************
 * calculator.js - pure calculation logic (no DOM access)
 * ----------------------------------------------------------
 * The UI used to pass the display text straight to eval().
 * That executes *any* JavaScript typed into the box and
 * treats numbers with a leading zero ("010") as legacy octal.
 *
 * This module parses the expression itself instead:
 *   1. tokenize()  → splits "12+3*4" into numbers and operators
 *   2. evaluate()  → applies * and / before + and - (precedence)
 *
 * It works both in the browser (window.Calculator) and in
 * Node.js (require("./calculator.js")) so it can be unit tested.
 ************************************************************/
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Calculator = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const OPERATORS = "+-*/";
  const MAX_EXPRESSION_LENGTH = 32;

  /** Thrown when an expression divides by zero (eval() returned Infinity). */
  class DivisionByZeroError extends Error {
    constructor() {
      super("Division by zero");
      this.name = "DivisionByZeroError";
    }
  }

  /**
   * Split an expression string into tokens.
   * A "-" at the start, or directly after another operator,
   * is treated as the sign of the following number.
   * @param {string} expression
   * @returns {Array<number|string>} numbers and operator characters
   */
  function tokenize(expression) {
    if (typeof expression !== "string") {
      throw new TypeError("Expression must be a string");
    }
    const tokens = [];
    let i = 0;
    const text = String(expression).replace(/\s+/g, "");

    while (i < text.length) {
      const ch = text[i];
      const prev = tokens[tokens.length - 1];
      const expectNumber = tokens.length === 0 || typeof prev === "string";

      if (/[0-9.]/.test(ch) || (ch === "-" && expectNumber)) {
        let j = i + 1;
        while (j < text.length && /[0-9.]/.test(text[j])) j++;
        const literal = text.slice(i, j);
        if (!/^-?(\d+\.?\d*|\.\d+)$/.test(literal)) {
          throw new Error("Invalid number: " + literal);
        }
        tokens.push(Number(literal)); // Number("010") === 10, not octal 8
        i = j;
      } else if (OPERATORS.includes(ch)) {
        if (expectNumber) throw new Error("Unexpected operator: " + ch);
        tokens.push(ch);
        i++;
      } else {
        throw new Error("Invalid character: " + ch);
      }
    }
    return tokens;
  }

  /**
   * Evaluate an arithmetic expression with + - * / and the
   * usual precedence (* and / before + and -).
   * @param {string} expression e.g. "12+3*4"
   * @returns {number} e.g. 24
   * @throws {DivisionByZeroError} when dividing by zero
   * @throws {Error} when the expression is empty or malformed
   */
  function evaluate(expression) {
    const tokens = tokenize(expression);
    if (tokens.length === 0) throw new Error("Empty expression");
    if (typeof tokens[tokens.length - 1] === "string") {
      throw new Error("Expression ends with an operator");
    }

    // Pass 1: fold * and / into the running term.
    const terms = [tokens[0]];
    for (let i = 1; i < tokens.length; i += 2) {
      const op = tokens[i];
      const value = tokens[i + 1];
      if (op === "*") terms[terms.length - 1] *= value;
      else if (op === "/") {
        if (value === 0) throw new DivisionByZeroError();
        terms[terms.length - 1] /= value;
      }
      else terms.push(op, value);
    }

    // Pass 2: apply + and - from left to right.
    let result = terms[0];
    for (let i = 1; i < terms.length; i += 2) {
      result = terms[i] === "+" ? result + terms[i + 1] : result - terms[i + 1];
    }
    if (!Number.isFinite(result)) {
      throw new Error("Result out of range");
    }
    return result;
  }

  /**
   * Turn a result into display text, hiding binary floating-point
   * noise such as 10/3 = 3.3333333333333335 or 0.1+0.2 = 0.30000000000000004.
   * Exponential notation is expanded, so 1/10000000000 shows
   * "0.0000000001" instead of "1e-10".
   * @param {number} value
   * @returns {string}
   */
  function formatResult(value) {
    if (!Number.isFinite(value)) {
      throw new Error("Non-finite result");
    }
    const text = String(parseFloat(value.toPrecision(12)));
    // Very large (>= 1e21) or very small (< 1e-6) numbers stringify in
    // exponential form ("1e-10"). Show plain decimal notation instead.
    if (/e/i.test(text)) {
      // Expand the digits directly: toLocaleString() only supports up to
      // 100 fractional digits and would turn values like 1e-110 into 0.
      const [mantissa, exponentText] = text.split("e");
      const exponent = Number(exponentText);
      const sign = mantissa.startsWith("-") ? "-" : "";
      const digits = mantissa.replace("-", "").replace(".", "");
      if (exponent < 0) {
        return sign + "0." + "0".repeat(-exponent - 1) + digits;
      }
      const zeros = exponent - (digits.length - 1);
      if (zeros >= 0) return sign + digits + "0".repeat(zeros);
      const point = digits.length + zeros;
      return sign + digits.slice(0, point) + "." + digits.slice(point);
    }
    return text;
  }

  /**
   * True when the display holds a message such as "Error" rather
   * than an expression the user can keep typing into.
   * @param {string} text
   */
  function isMessage(text) {
    return /[^0-9.+\-*/]/.test(text);
  }

  /**
   * Text after pressing a digit key.
   * After an error message, or right after "=" (startFresh), the
   * digit starts a new expression instead of being glued on
   * ("Error5" or "245" after 24 was shown).
   * @param {string} current display text
   * @param {string} digit "0".."9"
   * @param {boolean} [startFresh] true right after a calculation
   * @returns {string}
   */
  function appendDigit(current, digit, startFresh = false) {
    if (startFresh || isMessage(current)) return digit;
    if (current.length >= MAX_EXPRESSION_LENGTH) return current;
    return current + digit;
  }

  /**
   * Text after pressing an operator key.
   * → "-" on an empty display starts a negative number ("-5")
   * → "-" after * or / makes the next number negative ("2*-3")
   * → any other operator replaces the trailing one, so a
   *   mis-typed "12+" becomes "12*" when "*" is pressed
   * → ignored after an error message
   * @param {string} current display text
   * @param {string} operator one of + - * /
   * @param {boolean} [afterResult] true when the display shows a calculated result
   * @returns {string}
   */
  function appendOperator(current, operator, afterResult = false) {
    if (isMessage(current)) return current;
    if (current === "") return operator === "-" ? "-" : "";

    const last = current.slice(-1);
    if (!OPERATORS.includes(last)) {
      // Results can be longer than 32 characters (very large or tiny numbers).
      // Still allow a following operator so the user can continue calculating.
      if (!afterResult && current.length >= MAX_EXPRESSION_LENGTH) return current;
      return current + operator;
    }
    if (operator === "-" && (last === "*" || last === "/")) {
      if (current.length >= MAX_EXPRESSION_LENGTH) return current;
      return current + operator;
    }

    // Swap the trailing operator(s) for the new one, e.g. "2*-" → "2+".
    const base = current.replace(/[+\-*/]+$/, "");
    return base === "" ? current : base + operator;
  }

  /**
   * True when the number currently being typed already contains a
   * decimal point (the segment after the last binary operator).
   * @param {string} current
   * @returns {boolean}
   */
  function currentSegmentHasDecimal(current) {
    for (let i = current.length - 1; i >= 0; i--) {
      const ch = current[i];
      if (ch === "+" || ch === "*" || ch === "/") {
        return current.slice(i + 1).includes(".");
      }
      if (ch === "-") {
        if (i === 0) return current.includes(".");
        const prev = current[i - 1];
        if (OPERATORS.includes(prev)) continue; // unary minus
        return current.slice(i + 1).includes(".");
      }
    }
    return current.includes(".");
  }

  /**
   * Text after pressing the decimal-point key.
   * → empty / message / just-evaluated → "0."
   * → after an operator → append "0."
   * → otherwise append "." only if this number has no decimal yet
   * @param {string} current display text
   * @param {boolean} [startFresh] true right after a calculation
   * @returns {string}
   */
  function appendDecimal(current, startFresh = false) {
    if (startFresh || isMessage(current) || current === "") {
      return "0.";
    }

    const last = current.slice(-1);
    if (OPERATORS.includes(last)) {
      if (current.length + 2 > MAX_EXPRESSION_LENGTH) return current;
      return current + "0.";
    }

    if (currentSegmentHasDecimal(current)) return current;
    if (current.length >= MAX_EXPRESSION_LENGTH) return current;
    return current + ".";
  }

  /**
   * Text after pressing backspace: drop the last character,
   * or clear the display entirely if it shows an error message.
   * @param {string} current display text
   * @returns {string}
   */
  function backspace(current) {
    return isMessage(current) ? "" : current.slice(0, -1);
  }

  /**
   * Apply an input rule to an expression continuing a long calculated result.
   * The previous result is represented by one placeholder digit, so the
   * characters entered after it still have the normal 32-character allowance.
   * @param {string} current
   * @param {string} retained previous result at the start of current
   * @param {(text: string) => string} apply
   * @returns {string}
   */
  function editContinuedResult(current, retained, apply) {
    if (
      !retained ||
      current.length <= retained.length ||
      !current.startsWith(retained)
    ) {
      return apply(current);
    }
    const suffix = current.slice(retained.length);
    return retained + apply("1" + suffix).slice(1);
  }

  /**
   * Validate a pasted expression and return display-ready text.
   * Trailing operators are allowed so the user can continue typing.
   * @param {string} pasted
   * @returns {string|null} null when the clipboard does not contain valid input
   */
  function normalizePaste(pasted) {
    if (typeof pasted !== "string") return null;
    const text = pasted
      .replace(/\s+/g, "")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-");
    if (!text || text.length > MAX_EXPRESSION_LENGTH) return null;
    try {
      const tokens = tokenize(text);
      // A parsed trailing operator can be completed with a dummy number.
      if (typeof tokens[tokens.length - 1] === "string") evaluate(text + "1");
      else evaluate(text);
    } catch (error) {
      // Division by zero is still a well-formed expression the user may edit.
      if (!(error instanceof DivisionByZeroError)) return null;
    }
    return text;
  }

  return {
    OPERATORS,
    MAX_EXPRESSION_LENGTH,
    DivisionByZeroError,
    tokenize,
    evaluate,
    formatResult,
    isMessage,
    appendDigit,
    appendOperator,
    appendDecimal,
    backspace,
    editContinuedResult,
    normalizePaste,
  };
});
