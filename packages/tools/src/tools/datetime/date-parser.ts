import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { parseEpochInstant } from "./epoch-instant";
import { LocalTimeError } from "./zoned-time";

const inputSchema = z.object({
  input: z.string().describe("Date string to parse"),
});

const outputSchema = z.object({
  output: z.string().describe("Parsed date information"),
  valid: z.boolean().describe("Whether the date string was parseable"),
  iso: z.string().optional().describe("ISO 8601 format"),
  timestamp: z.number().optional().describe("Unix timestamp"),
  year: z.number().optional(),
  month: z.number().optional(),
  day: z.number().optional(),
  hours: z.number().optional(),
  minutes: z.number().optional(),
  seconds: z.number().optional(),
  dayOfWeek: z.string().optional(),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function execute(input: Input): Output {
  const str = input.input.trim();
  if (!str) throw new Error("Input cannot be empty");

  let instant: ReturnType<typeof parseEpochInstant>;
  try {
    instant = parseEpochInstant(str);
  } catch (error) {
    if (error instanceof LocalTimeError)
      return { output: error.message, valid: false };
    return {
      output: `Unable to parse "${str}" as a date`,
      valid: false,
    };
  }

  const { date, iso } = instant;
  const lines: string[] = [];
  lines.push(`Parsed Date: ${iso}`);
  lines.push(`Year:        ${date.getUTCFullYear()}`);
  lines.push(`Month:       ${date.getUTCMonth() + 1}`);
  lines.push(`Day:         ${date.getUTCDate()}`);
  lines.push(`Day of Week: ${DAYS[date.getUTCDay()]}`);
  lines.push(`Hours:       ${date.getUTCHours()}`);
  lines.push(`Minutes:     ${date.getUTCMinutes()}`);
  lines.push(`Seconds:     ${date.getUTCSeconds()}`);
  lines.push(`Timestamp:   ${Math.floor(date.getTime() / 1000)}`);

  return {
    output: lines.join("\n"),
    valid: true,
    iso,
    timestamp: Math.floor(date.getTime() / 1000),
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hours: date.getUTCHours(),
    minutes: date.getUTCMinutes(),
    seconds: date.getUTCSeconds(),
    dayOfWeek: DAYS[date.getUTCDay()],
  };
}

export const dateParser = defineTool({
  meta: {
    id: "datetime/date-parser",
    name: "Date Parser",
    description:
      "Free online date parser — parse any date string format into year, month, day, and time components instantly in your browser. No data is stored. Handles ISO 8601, timestamps, and natural formats.",
    category: "datetime",
    subgroup: "Date Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["date", "parse", "extract", "components", "string"],
    examples: [
      {
        title: "Parse ISO Date String",
        description: "Parse an ISO 8601 date string into its components",
        input: "2025-03-15T14:30:00Z",
        output:
          "Parsed Date: 2025-03-15T14:30:00.000Z\nYear:        2025\nMonth:       3\nDay:         15\nDay of Week: Saturday\nHours:       14\nMinutes:     30\nSeconds:     0\nTimestamp:   1742049000",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
