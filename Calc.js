/************************************************************
 * STEP 1: WAIT FOR HTML TO LOAD
 * ----------------------------------------------------------
 * The browser reads HTML from top to bottom.
 * If JavaScript runs before buttons exist in the page,
 * document.getElementById() will return null.
 *
 * DOMContentLoaded ensures:
 * → All HTML elements are available
 * → Safe to attach event listeners
 ************************************************************/
document.addEventListener("DOMContentLoaded", () => {

  /**********************************************************
   * STEP 2: GET THE DISPLAY ELEMENT
   * --------------------------------------------------------
   * This is the input box where:
   * → Numbers appear when buttons are clicked
   * → Result is shown after calculation
   *
   * It is readonly in index.html, so text can only enter it
   * through the buttons (and keyboard handler below) that
   * validate every keystroke.
   **********************************************************/
  const display = document.getElementById("res");


  /**********************************************************
   * STEP 3: GET ALL NUMBER BUTTONS
   * --------------------------------------------------------
   * We select buttons inside #keys EXCEPT Calculate, Clear,
   * Backspace and the decimal-point key.
   *
   * CSS selector explanation:
   * #keys button        → all buttons inside #keys
   * :not(#calc)         → exclude Calculate button
   * :not(.wide)         → exclude Clear and Backspace buttons
   * :not(#decimal)      → exclude the decimal-point button
   **********************************************************/
  const numberButtons = document.querySelectorAll(
    "#keys button:not(#calc):not(.wide):not(#decimal)"
  );


  /**********************************************************
   * STEP 4: GET OPERATOR BUTTONS (+ - * /)
   * --------------------------------------------------------
   * Each button is accessed using its unique ID
   **********************************************************/
  const addBtn   = document.getElementById("add");
  const subBtn   = document.getElementById("sub");
  const mulBtn   = document.getElementById("multi");
  const divBtn   = document.getElementById("div");


  /**********************************************************
   * STEP 5: GET ACTION BUTTONS
   **********************************************************/
  const calcBtn = document.getElementById("calc");
  const clearBtn = document.getElementById("clear");
  const backBtn = document.getElementById("back");
  const decimalBtn = document.getElementById("decimal");

  if (
    !display ||
    !addBtn ||
    !subBtn ||
    !mulBtn ||
    !divBtn ||
    !calcBtn ||
    !clearBtn ||
    !backBtn ||
    !decimalBtn
  ) {
    console.error("Calculator: required DOM elements are missing");
    return;
  }


  /**********************************************************
   * STEP 6: HANDLE NUMBER BUTTON CLICKS
   * --------------------------------------------------------
   * When a number button is clicked:
   * → Its text (1,2,3...) is appended to the display
   * → Right after a result or an error, it starts a new
   *   expression instead (see Calculator.appendDigit)
   *
   * justEvaluated remembers whether the display currently
   * shows the answer of the last calculation.
   **********************************************************/
  let justEvaluated = false;
  let continuedResult = "";
  let failedExpression = "";
  let failedContinuation = "";

  function addDigit(digit) {
    display.value = Calculator.editContinuedResult(display.value, continuedResult,
      text => Calculator.appendDigit(text, digit, justEvaluated));
    if (justEvaluated) continuedResult = "";
    justEvaluated = false;
  }

  numberButtons.forEach(button => {
    button.addEventListener("click", () => addDigit(button.innerText));
  });


  /**********************************************************
   * STEP 7: FUNCTION TO ADD OPERATORS SAFELY
   * --------------------------------------------------------
   * Calculator.appendOperator prevents:
   * → Starting with an operator (+12 ❌)
   * → Multiple operators in a row (12++ ❌)
   * → Operators after an error message (Error+ ❌)
   *
   * Pressing an operator after a result keeps the result,
   * so "24" then "+" continues with "24+".
   **********************************************************/
  function addOperator(operator) {
    const previous = display.value;
    const next = Calculator.editContinuedResult(previous, continuedResult,
      text => Calculator.appendOperator(text, operator, justEvaluated));
    // An ignored operator leaves a previous result unchanged.
    if (next === previous && justEvaluated) return;
    // Give the next part of a continued calculation its own input allowance,
    // even when the previous result already uses most of the 32 characters.
    if (
      justEvaluated &&
      next !== previous &&
      !Calculator.isMessage(previous)
    ) {
      continuedResult = previous;
    }
    display.value = next;
    justEvaluated = false;
  }


  /**********************************************************
   * STEP 8: ATTACH OPERATOR BUTTON EVENTS
   **********************************************************/
  addBtn.addEventListener("click", () => addOperator("+"));
  subBtn.addEventListener("click", () => addOperator("-"));
  mulBtn.addEventListener("click", () => addOperator("*"));
  divBtn.addEventListener("click", () => addOperator("/"));


  /**********************************************************
   * STEP 8b: DECIMAL POINT
   * --------------------------------------------------------
   * Calculator.appendDecimal starts "0." on a fresh display
   * and blocks a second "." inside the same number.
   **********************************************************/
  function addDecimal() {
    display.value = Calculator.editContinuedResult(display.value, continuedResult,
      text => Calculator.appendDecimal(text, justEvaluated));
    if (justEvaluated) continuedResult = "";
    justEvaluated = false;
  }

  decimalBtn.addEventListener("click", addDecimal);


  /**********************************************************
   * STEP 9: CALCULATE RESULT
   * --------------------------------------------------------
   * Calculator.evaluate() (from calculator.js) parses the
   * expression itself instead of running it through eval(),
   * so only numbers and + - * / are ever accepted.
   *
   * Example:
   * "12+3*4" → 24
   *
   * try/catch shows "Error" if the expression is invalid
   **********************************************************/
  calcBtn.addEventListener("click", () => {
    const expression = display.value;
    try {
      const result = Calculator.evaluate(expression);
      display.value = Calculator.formatResult(result);
      failedExpression = "";
      failedContinuation = "";
    } catch (error) {
      if (!Calculator.isMessage(expression)) {
        failedExpression = expression;
        failedContinuation = continuedResult;
      }
      display.value =
        error instanceof Calculator.DivisionByZeroError
          ? "Can't divide by 0"
          : "Error";
    }
    justEvaluated = true;
    continuedResult = "";
    const announcement = document.getElementById("announcement");
    if (announcement) {
      const message = Calculator.isMessage(display.value)
        ? display.value
        : "Result: " + display.value;
      // Changing the text announces repeated identical results as well.
      announcement.textContent =
        announcement.textContent === message ? message + "\u00a0" : message;
    }
  });


  /**********************************************************
   * STEP 10: CLEAR AND BACKSPACE
   * --------------------------------------------------------
   * C → empties the display
   * ⌫ → removes the last character (or clears an error)
   **********************************************************/
  function clearDisplay() {
    display.value = "";
    justEvaluated = false;
    continuedResult = "";
    failedExpression = "";
    failedContinuation = "";
  }

  function deleteLast() {
    // Backspace after an error restores the expression so it can be corrected.
    if (Calculator.isMessage(display.value) && failedExpression) {
      display.value = failedExpression;
      continuedResult = failedContinuation;
    } else {
      display.value = Calculator.backspace(display.value);
    }
    failedExpression = "";
    failedContinuation = "";
    justEvaluated = false;
    if (display.value.length <= continuedResult.length) continuedResult = "";
  }

  clearBtn.addEventListener("click", clearDisplay);
  backBtn.addEventListener("click", deleteLast);


  // Replace the display with a pasted expression only if it is valid.
  document.addEventListener("paste", event => {
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const text = Calculator.normalizePaste(clipboard.getData("text/plain"));
    if (text === null) return;
    event.preventDefault();
    display.value = text;
    justEvaluated = false;
    continuedResult = "";
    failedExpression = "";
    failedContinuation = "";
  });

  // Copy the whole display when Ctrl/Cmd+C is pressed and no text is selected.
  document.addEventListener("copy", event => {
    if (!event.clipboardData || !display.value) return;
    const selection = window.getSelection();
    if (selection && selection.toString()) return;
    if (
      document.activeElement === display &&
      display.selectionStart !== display.selectionEnd
    ) {
      return;
    }
    event.clipboardData.setData("text/plain", display.value);
    event.preventDefault();
  });

  /**********************************************************
   * STEP 11: KEYBOARD SUPPORT
   * --------------------------------------------------------
   * 0-9, ., and + - * /  → same as clicking the button
   * Enter or =       → Calculate
   * Backspace        → delete last character
   * Escape or Delete → clear
   *
   * Every key goes through the same functions as the buttons,
   * so the same validation rules apply.
   **********************************************************/
  document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key;
    if (/^[0-9]$/.test(key)) {
      addDigit(key);
    } else if (key === "." || event.code === "NumpadDecimal") {
      addDecimal();
    } else if (key.length === 1 && Calculator.OPERATORS.includes(key)) {
      addOperator(key);
    } else if (key === "Enter" || key === "=") {
      // When a keyboard user tabs to a button, Enter activates that button
      // (for example Clear). Otherwise Enter calculates as usual.
      const target = event.target;
      if (
        key === "Enter" &&
        target &&
        target.tagName === "BUTTON" &&
        target !== calcBtn &&
        typeof target.matches === "function" &&
        target.matches(":focus-visible")
      ) {
        return;
      }
      calcBtn.click();
    } else if (key === "Backspace") {
      deleteLast();
    } else if (key === "Escape" || key === "Delete") {
      clearDisplay();
    } else {
      return; // let the browser handle every other key
    }
    event.preventDefault();
  });

});
