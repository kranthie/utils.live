import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { parseEpochInstant } from "./epoch-instant";
import { isoWeek, isoYear } from "./calendar-date";

const inputSchema = z.object({
  input: z.string().describe("Date string"),
});

const outputSchema = z.object({
  output: z.string().describe("ISO week number information"),
  weekNumber: z.number().describe("ISO week number"),
  weekYear: z.number().describe("ISO week year"),
  dayOfWeek: z.number().describe("Day of week (1=Monday, 7=Sunday)"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const { date } = parseEpochInstant(input.input);

  const { year, week } = isoWeek(date);
  const dayOfWeek = date.getUTCDay() === 0 ? 7 : date.getUTCDay();
  const DAYS = [
    "",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const lines: string[] = [];
  lines.push(`Date: ${date.toISOString().split("T")[0]}`);
  lines.push(`ISO Week: ${isoYear(year)}-W${String(week).padStart(2, "0")}`);
  lines.push(`Week Number: ${week}`);
  lines.push(`Week Year: ${year}`);
  lines.push(`Day of Week: ${DAYS[dayOfWeek]} (${dayOfWeek})`);

  return {
    output: lines.join("\n"),
    weekNumber: week,
    weekYear: year,
    dayOfWeek,
  };
}

export const weekNumber = defineTool({
  meta: {
    id: "datetime/week-number",
    name: "Week Number",
    description:
      "Free online week number calculator — get the ISO week number for any date instantly in your browser. No data is stored. Shows ISO week year, week number, and day of week.",
    category: "datetime",
    subgroup: "Date Calculation",
    tier: ToolTier.CLIENT,
    keywords: ["week", "number", "iso", "date", "calendar"],
    examples: [
      {
        title: "Get ISO Week Number",
        description: "Find the ISO week number for a specific date",
        input: "2025-03-15",
        output:
          "Date: 2025-03-15\nISO Week: 2025-W11\nWeek Number: 11\nWeek Year: 2025\nDay of Week: Saturday (6)",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
