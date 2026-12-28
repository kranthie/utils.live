import { Decimal } from "decimal.js";
import { z } from "zod";

// Keep the application's other decimal users independent of this precision.
// Ratios stay separate until the final division, so 60 rpm is exactly 1 Hz.
const Amount = Decimal.clone({
  // Covers the input range even when temperature offsets cross 300 places.
  precision: 448,
  rounding: Decimal.ROUND_HALF_EVEN,
  toExpNeg: -24,
  toExpPos: 65,
});
export type Factors = Record<
  string,
  number | string | readonly [number | string, number | string]
>;

export const measurementSchema = z.object({
  output: z.string().describe("Converted value"),
  conversions: z
    .record(z.string(), z.string())
    .describe("Values in every supported unit"),
  rounded: z.array(z.string()).describe("Results rounded for display"),
});

export const digitsSchema = z
  .enum(["auto", "4", "6", "10", "15", "20"])
  .default("auto")
  .describe(
    "Maximum significant digits in converted units. Auto preserves large integers and uses at least 20 digits for repeating fractions."
  );

type Conversion = (value: Decimal, from: string, to: string) => Decimal;

export function measurement(
  text: string,
  units: readonly string[],
  from: string,
  to: string,
  convert: Conversion,
  precision: z.infer<typeof digitsSchema> | "currency" = "auto"
): z.infer<typeof measurementSchema> {
  const input = text.trim();
  if (
    input.length > 512 ||
    !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(input)
  ) {
    throw new Error(
      "Invalid number. Enter one decimal value or use scientific notation."
    );
  }
  const value = new Amount(input);
  if (
    !value.isFinite() ||
    (value.isZero() && /[1-9]/.test(input.split(/e/i)[0]!)) ||
    Math.abs(value.e) > 308 ||
    value.sd() > 96
  ) {
    throw new Error(
      "Use at most 96 significant digits and an exponent between −308 and 308."
    );
  }
  const currency = precision === "currency";
  const digits = currency || precision === "auto" ? null : Number(precision);
  const conversions: Record<string, string> = {};
  const rounded: string[] = [];
  for (const unit of units) {
    const raw = convert(value, from, unit);
    if (!raw.isFinite())
      throw new Error("This conversion has no finite result.");
    // Keep the original quantity in the table even if another unit is
    // rounded for export. Never use a displayed result as the next input.
    let display = raw;
    if (currency) display = raw.toDecimalPlaces(2);
    else if (digits !== null && unit !== from)
      display = raw.toSignificantDigits(digits);
    else if (raw.sd() > 96)
      display = raw.toSignificantDigits(Math.max(value.sd(), 20));
    if (!raw.equals(display)) rounded.push(unit);
    conversions[unit] = currency ? display.toFixed(2) : display.toString();
  }
  const output = conversions[to];
  if (output === undefined) throw new Error("Unknown target unit.");
  return { output, conversions, rounded };
}

function ratio(
  factors: Factors,
  key: string
): readonly [number | string, number | string] {
  const factor = factors[key];
  if (factor === undefined) throw new Error("Unknown unit.");
  return typeof factor === "object" ? factor : [factor, 1];
}

export function scale(factors: Factors): Conversion {
  return (value, from, to) => {
    if (from === to) return value;
    const [a, b] = ratio(factors, from);
    const [c, d] = ratio(factors, to);
    return value.times(a).times(d).div(new Amount(b).times(c));
  };
}

export const temperature: Conversion = (value, from, to) => {
  if (from === to) return value;
  // Convert via nine times the Celsius value to keep the offset exact before division.
  const scaled =
    from === "F"
      ? value.minus(32).times(5)
      : (from === "K" ? value.minus("273.15") : value).times(9);
  if (to === "F") return scaled.plus(160).div(5);
  if (to === "K") return scaled.plus("2458.35").div(9);
  return scaled.div(9);
};

// Fuel consumption is the reciprocal of distance per unit of fuel.
// One international mile is 1.609344 km. Gallons are US liquid or Imperial.
const efficiency: Factors = {
  mpg: ["1.609344", "3.785411784"],
  mpgUK: ["1.609344", "4.54609"],
  kmL: 1,
};
export const fuelEconomy: Conversion = (value, from, to) => {
  if (!value.isPositive() || value.isZero())
    throw new Error("Enter a positive fuel economy.");
  if (from === to) return value;
  if (from === "L100km" || to === "L100km") {
    const [a, b] = ratio(efficiency, from === "L100km" ? to : from);
    return new Amount(100).times(b).div(value.times(a));
  }
  return scale(efficiency)(value, from, to);
};
