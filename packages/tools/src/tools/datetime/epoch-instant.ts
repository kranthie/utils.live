import { z } from "zod";
import { validateDatePart } from "./calendar-date";
import { calendarMillis, type SourceZone } from "./zoned-time";

const fractionalDigits = {
  seconds: 9,
  milliseconds: 6,
  microseconds: 3,
  nanoseconds: 0,
} as const;

type Unit = keyof typeof fractionalDigits;
export const epochUnits = [
  "auto",
  "seconds",
  "milliseconds",
  "microseconds",
  "nanoseconds",
] as const;
export const epochOptions = z.object({
  inputUnit: z
    .enum(epochUnits)
    .default("auto")
    .describe(
      "Auto estimates the unit from the number of digits before the decimal point. Choose the known unit for ambiguous values, or use Auto for date strings."
    ),
});
export type EpochOptions = z.infer<typeof epochOptions>;

interface ParsedInstant {
  ns: bigint;
  interpretation: string;
}

// Both UIs consume the exact decimal strings. Whole seconds and milliseconds
// in the API are useful for Date, but lose precision for copy actions.
export const instantFields = z.object({
  iso: z.string(),
  interpretation: z.string(),
  seconds: z.string(),
  milliseconds: z.string(),
  microseconds: z.string(),
  nanoseconds: z.string(),
});
type EpochConversion = z.infer<typeof instantFields> & { date: Date };

export function displayInstant(
  instant: EpochConversion
): z.infer<typeof instantFields> {
  return instantFields.parse(instant);
}

const maxNanoseconds = 8_640_000_000_000_000_000_000n;
const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
const outOfRange = "Timestamp is outside the supported date range.";

function inferredUnit(digits: number): Unit {
  if (digits <= 10) return "seconds";
  if (digits <= 13) return "milliseconds";
  if (digits <= 16) return "microseconds";
  return "nanoseconds";
}

function trimFraction(fraction: string): string {
  let end = fraction.length;
  while (end > 0 && fraction[end - 1] === "0") end--;
  return fraction.slice(0, end);
}

function decimalInstant(
  value: string,
  selection: EpochOptions["inputUnit"]
): ParsedInstant {
  const [integer, fraction = ""] = value.replace(/^[+-]/, "").split(".");
  const whole = integer!.replace(/^0+/, "") || "0";
  const unit = selection === "auto" ? inferredUnit(whole.length) : selection;
  const precision = fractionalDigits[unit];
  const significantFraction = trimFraction(fraction);
  if (significantFraction.length > precision) {
    throw new Error(
      "The timestamp must be representable in whole nanoseconds."
    );
  }
  if (whole.length + precision > maxNanoseconds.toString().length) {
    throw new Error(outOfRange);
  }
  const magnitude = BigInt(whole + significantFraction.padEnd(precision, "0"));
  return {
    ns: value.startsWith("-") ? -magnitude : magnitude,
    interpretation:
      selection === "auto"
        ? `Input unit: ${unit} (estimated from digit count; choose the known unit to override).`
        : `Input unit: ${unit} (selected).`,
  };
}

// Validate civil components before Date.parse can roll an invalid day into the
// next month. Preserve local time and offset handling for native date inputs.
function calendarInstant(value: string, source?: SourceZone): ParsedInstant {
  try {
    validateDatePart(value);
  } catch (error) {
    if (source)
      throw new Error(
        "Enter a valid date and time, for example 2026-01-15T09:00."
      );
    throw error;
  }
  // Split off sub-millisecond digits before resolving the source time zone.
  const fraction = /(\d{2}:\d{2}:\d{2})\.(\d+)/.exec(value);
  const digits = trimFraction(fraction?.[2] ?? "");
  if (digits.length > 9) throw new Error("Date precision exceeds nanoseconds.");
  if (fraction && fraction[1] === "24:00:00" && digits) {
    throw new Error("24:00 must be exactly midnight.");
  }
  const nanos = digits.padEnd(9, "0");
  const dateInput = fraction
    ? value.replace(fraction[0], `${fraction[1]}.${nanos.slice(0, 3)}`)
    : value;
  const ms = calendarMillis(dateInput, source);
  if (!Number.isFinite(ms)) {
    throw new Error(
      "Enter a decimal timestamp or a valid date, such as 2025-01-01T00:00:00Z."
    );
  }
  return {
    ns: BigInt(ms) * 1_000_000n + BigInt(nanos.slice(3)),
    interpretation: "Input: calendar date.",
  };
}

function decimalValue(ns: bigint, places: number): string {
  const sign = ns < 0n ? "-" : "";
  const digits = (ns < 0n ? -ns : ns).toString().padStart(places + 1, "0");
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return sign + digits.slice(0, -places) + (fraction ? "." + fraction : "");
}

export function parseEpochInstant(
  input: string,
  selection: EpochOptions["inputUnit"] = "auto",
  source?: SourceZone
): EpochConversion {
  const value = input.trim();
  if (!value) throw new Error("Input cannot be empty");
  const numeric = decimalPattern.test(value);
  if (!numeric && (selection !== "auto" || !Number.isNaN(Number(value)))) {
    throw new Error(
      "Enter a decimal timestamp in the selected unit. Use Auto for date strings."
    );
  }
  const { ns, interpretation } = numeric
    ? decimalInstant(value, selection)
    : calendarInstant(value, source);
  if (ns < -maxNanoseconds || ns > maxNanoseconds) throw new Error(outOfRange);

  // BigInt division truncates toward zero. Use the preceding millisecond for
  // pre-1970 instants so -1 ns is 1969-12-31T23:59:59.999999999Z.
  const subMs = ((ns % 1_000_000n) + 1_000_000n) % 1_000_000n;
  const ms = Number((ns - subMs) / 1_000_000n);
  const date = new Date(ms);
  const iso = subMs
    ? date.toISOString().slice(0, -1) +
      subMs.toString().padStart(6, "0").replace(/0+$/, "") +
      "Z"
    : date.toISOString();
  return {
    date,
    iso,
    interpretation,
    seconds: decimalValue(ns, 9),
    milliseconds: decimalValue(ns, 6),
    microseconds: decimalValue(ns, 3),
    nanoseconds: ns.toString(),
  };
}

/** Distinguish a calendar number from a timestamp before range validation.
 * An invalid Excel serial or Julian day must never fall through as Unix seconds. */
export function calendarNumberOrInstant(
  value: string,
  unit: EpochOptions["inputUnit"] | "excel-serial" | "julian-day"
): number | EpochConversion {
  // The date picker always inserts calendar text for Today and Now.
  // This selector only applies to numbers.
  if (!decimalPattern.test(value)) return parseEpochInstant(value);
  if (unit === "excel-serial" || unit === "julian-day") return Number(value);
  const digits = value.replace(/^[+-]?0*/, "").split(".")[0]!.length;
  if (unit === "auto" && digits <= 8) return Number(value);
  return parseEpochInstant(value, unit);
}
