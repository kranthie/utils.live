import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { parseEpochInstant } from "./epoch-instant";
import { isoYear, isoWeek, utcDayOfYear } from "./calendar-date";

const inputSchema = z.object({
  input: z.string().describe("Date string or ISO 8601 string to convert"),
});

const outputSchema = z.object({
  output: z.string().describe("ISO 8601 formatted string"),
  dateOnly: z.string().describe("Date only (YYYY-MM-DD)"),
  dateTime: z.string().describe("Date and time (YYYY-MM-DDTHH:mm:ss)"),
  full: z.string().describe("Full ISO with timezone"),
  week: z.string().describe("ISO week date (YYYY-Www)"),
  ordinal: z.string().describe("ISO ordinal date (YYYY-DDD)"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const { date, iso: full } = parseEpochInstant(input.input);

  const dateOnly = date.toISOString().split("T")[0]!;
  const dateTime = date.toISOString().replace(/\.\d{3}Z$/, "");

  const { year, week } = isoWeek(date);
  const weekStr = `${isoYear(year)}-W${String(week).padStart(2, "0")}`;

  const dayOfYear = utcDayOfYear(date);
  const ordinal = `${isoYear(date.getUTCFullYear())}-${String(dayOfYear).padStart(3, "0")}`;

  const lines: string[] = [];
  lines.push(`ISO 8601 Formats:`);
  lines.push(`  Date:      ${dateOnly}`);
  lines.push(`  DateTime:  ${dateTime}`);
  lines.push(`  Full:      ${full}`);
  lines.push(`  Week:      ${weekStr}`);
  lines.push(`  Ordinal:   ${ordinal}`);

  return {
    output: lines.join("\n"),
    dateOnly,
    dateTime,
    full,
    week: weekStr,
    ordinal,
  };
}

export const iso8601Converter = defineTool({
  meta: {
    id: "datetime/iso8601-converter",
    name: "ISO 8601 Converter",
    description:
      "Free online ISO 8601 converter — convert dates to all ISO 8601 representations instantly in your browser. No data is stored. Shows date-only, date-time, full, ISO week, and ordinal formats.",
    category: "datetime",
    subgroup: "Date Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["iso", "8601", "date", "format", "convert", "standard"],
    examples: [
      {
        title: "Convert Date to ISO Formats",
        description: "Convert a date to all ISO 8601 representations",
        input: "2025-03-15T14:30:00Z",
        output:
          "ISO 8601 Formats:\n  Date:      2025-03-15\n  DateTime:  2025-03-15T14:30:00\n  Full:      2025-03-15T14:30:00.000Z\n  Week:      2025-W11\n  Ordinal:   2025-074",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
