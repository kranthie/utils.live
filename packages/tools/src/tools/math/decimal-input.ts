import { Decimal } from "decimal.js";

// Local precision avoids changing other tools' rounding or display settings.
export const Quantity = Decimal.clone({
  precision: 128,
  rounding: Decimal.ROUND_HALF_UP,
});

export function readDecimal(value: string, maxExponent = 308): Decimal {
  const token = value.trim();
  if (
    token.length > 512 ||
    !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(token)
  ) {
    throw new Error(
      "Enter a complete decimal number, optionally in scientific notation."
    );
  }
  const number = new Quantity(token);
  if (
    !number.isFinite() ||
    Math.abs(number.e) > maxExponent ||
    number.sd() > 96 ||
    (number.isZero() && /[1-9]/.test(token.split(/e/i)[0]!))
  ) {
    throw new Error(
      "Use up to 96 significant digits and an exponent between −" +
        maxExponent +
        " and " +
        maxExponent +
        "."
    );
  }
  return number;
}

export function decimalList(value: string): Decimal[] {
  const text = value.trim();
  if (!text || /^,|,$|,\s*,/.test(text))
    throw new Error("Missing value. Separate numbers with commas or spaces.");
  return text.split(/[\s,]+/).map((token) => readDecimal(token));
}

// A sum may span the entire accepted exponent range. Accumulate before
// rounding so cancellation (e.g. 1e200 + 1 - 1e200) preserves small terms.
const Total = Quantity.clone({ precision: 736 });
export function sumDecimals(values: Decimal[]): Decimal {
  return values.reduce((sum, value) => sum.plus(value), new Total(0));
}

export function displayDecimal(value: Decimal): string {
  if (!value.isFinite())
    throw new Error("The result is outside the supported range.");
  if (value.sd() <= 96) return value.toString();
  // Keep concise approximations for repeating decimals in ordinary ranges.
  if (value.e >= -6 && value.e <= 14) return value.toNumber().toString();
  return value.toSignificantDigits(24).toString();
}
