import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { parseEpochInstant } from "./epoch-instant";
import { addUTCMonths } from "./calendar-date";

const inputSchema = z.object({
  input: z.string().describe("Base date string"),
});

const optionsSchema = z.object({
  operation: z
    .enum(["add", "subtract"])
    .default("add")
    .describe("Add or subtract"),
  years: z.number().int().default(0).describe("Years to add/subtract"),
  months: z.number().int().default(0).describe("Months to add/subtract"),
  weeks: z.number().default(0).describe("Weeks to add/subtract"),
  days: z.number().default(0).describe("Days to add/subtract"),
  hours: z.number().default(0).describe("Hours to add/subtract"),
  minutes: z.number().default(0).describe("Minutes to add/subtract"),
  seconds: z.number().default(0).describe("Seconds to add/subtract"),
});

const outputSchema = z.object({
  output: z.string().describe("Resulting date"),
  original: z.string().describe("Original date"),
  result: z.string().describe("Result ISO string"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input, options?: Options): Output {
  const original = parseEpochInstant(input.input);
  const { date } = original;
  const direction = options?.operation === "subtract" ? -1 : 1;
  const months = (options?.years ?? 0) * 12 + (options?.months ?? 0);
  const result = addUTCMonths(date, direction * months);
  const elapsed =
    (options?.weeks ?? 0) * 604800000 +
    (options?.days ?? 0) * 86400000 +
    (options?.hours ?? 0) * 3600000 +
    (options?.minutes ?? 0) * 60000 +
    (options?.seconds ?? 0) * 1000;
  const ms = Math.round(elapsed);
  if (
    !Number.isSafeInteger(ms) ||
    Math.abs(ms - elapsed) > Number.EPSILON * Math.abs(elapsed) * 2
  )
    throw new Error("Use a duration that fits in whole milliseconds.");
  result.setTime(result.getTime() + direction * ms);
  if (!Number.isFinite(result.getTime()))
    throw new Error("Result is outside the supported date range.");

  // Calendar clamping and whole-millisecond increments leave smaller units
  // untouched, including a fractional instant just before the Unix epoch.
  const subMs =
    BigInt(original.nanoseconds) - BigInt(date.getTime()) * 1_000_000n;
  const changed = parseEpochInstant(
    String(BigInt(result.getTime()) * 1_000_000n + subMs),
    "nanoseconds"
  );
  const lines: string[] = [];
  lines.push(`Original: ${original.iso}`);
  lines.push(`Result:   ${changed.iso}`);

  return {
    output: lines.join("\n"),
    original: original.iso,
    result: changed.iso,
  };
}

export const dateAddSubtract = defineTool({
  meta: {
    id: "datetime/date-add-subtract",
    name: "Date Add/Subtract",
    description:
      "Free online date add/subtract tool — add or subtract days, months, and years from any date instantly in your browser. No data is stored. Supports hours, minutes, seconds, and weeks.",
    category: "datetime",
    subgroup: "Date Calculation",
    tier: ToolTier.CLIENT,
    keywords: ["date", "add", "subtract", "calculate", "offset"],
    examples: [
      {
        title: "Parse Date for Add/Subtract",
        description:
          "Parse a date (with default add-0 options, returns same date)",
        input: "2025-01-15T00:00:00Z",
        output:
          "Original: 2025-01-15T00:00:00.000Z\nResult:   2025-01-15T00:00:00.000Z",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
