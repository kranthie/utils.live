import type { Decimal } from "decimal.js";
import { readDecimal, sumDecimals } from "./decimal-input";

// Parsing tokens instead of removing spaces prevents "1 2" from becoming 12.
export function evaluateExpression(expression: string): Decimal {
  const text = expression.trim();
  if (!text) throw new Error("Enter a mathematical expression.");
  if (text.length > 4096)
    throw new Error("Use at most 4,096 characters in an expression.");
  const numeric = /(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/iy;
  let position = 0;
  function peek(): string {
    while (position < text.length && /\s/.test(text.charAt(position)))
      position++;
    return text.charAt(position);
  }
  function checked(value: Decimal): Decimal {
    if (!value.isFinite() || Math.abs(value.e) > 10000)
      throw new Error(
        "The expression has no finite real result in the supported range."
      );
    return value;
  }

  function sum(depth: number): Decimal {
    let value = term(depth);
    while (peek() === "+" || peek() === "-") {
      const op = text.charAt(position++);
      const right = term(depth);
      // Use the same wide accumulator as statistics so smaller terms survive
      // a later cancellation, even inside a parenthesized sub-expression.
      value = checked(
        sumDecimals([value, op === "+" ? right : right.negated()])
      );
    }
    return value;
  }

  function term(depth: number): Decimal {
    let value = signedPower(depth);
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = text.charAt(position++);
      const right = signedPower(depth);
      if (op !== "*" && right.isZero())
        throw new Error("Division or remainder by zero is undefined.");
      value = checked(
        op === "*"
          ? value.times(right)
          : op === "/"
            ? value.div(right)
            : value.mod(right)
      );
    }
    return value;
  }

  // Powers bind more tightly than a leading sign, and group from the right.
  function signedPower(depth: number): Decimal {
    if (depth > 128)
      throw new Error("Use fewer nested parentheses or exponents.");
    let negative = false;
    while (peek() === "+" || peek() === "-") {
      if (text.charAt(position++) === "-") negative = !negative;
    }
    let value: Decimal;
    if (peek() === "(") {
      position++;
      value = sum(depth + 1);
      if (peek() !== ")") throw new Error("Missing closing parenthesis.");
      position++;
    } else {
      numeric.lastIndex = position;
      const match = numeric.exec(text);
      if (!match)
        throw new Error(
          "Expected a number at position " + (position + 1) + "."
        );
      value = readDecimal(match[0]);
      position = numeric.lastIndex;
    }
    if (peek() === "^") {
      position++;
      const exponent = signedPower(depth + 1);
      if (exponent.abs().gt(10000))
        throw new Error("Use an exponent between −10,000 and 10,000.");
      value = checked(value.pow(exponent));
    }
    return negative ? value.negated() : value;
  }

  const value = sum(0);
  if (peek())
    throw new Error("Expected an operator at position " + (position + 1) + ".");
  return value;
}
