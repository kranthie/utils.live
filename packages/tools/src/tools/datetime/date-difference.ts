import { z } from "zod";
import { parseEpochInstant } from "./epoch-instant";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input1: z.string().describe("Start date"),
  input2: z.string().describe("End date"),
});

const outputSchema = z.object({
  output: z.string().describe("Difference summary"),
  original: z.string().describe("Start date"),
  modified: z.string().describe("End date"),
  days: z.number().describe("Difference in days"),
  weeks: z.number().describe("Difference in weeks"),
  months: z.number().describe("Approximate months"),
  years: z.number().describe("Approximate years"),
  hours: z.number().describe("Difference in hours"),
  minutes: z.number().describe("Difference in minutes"),
  seconds: z.number().describe("Difference in seconds"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const first = parseEpochInstant(input.input1);
  const second = parseEpochInstant(input.input2);
  // Subtract complete instants before flooring. Losing a fraction at each end
  // can turn 0.999999999 seconds into one completed second.
  const elapsed = BigInt(second.nanoseconds) - BigInt(first.nanoseconds);
  const seconds = Number((elapsed < 0n ? -elapsed : elapsed) / 1_000_000_000n);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.round((days / 30.44) * 100) / 100;
  const years = Math.round((days / 365.25) * 100) / 100;

  const lines: string[] = [];
  lines.push(`From: ${first.iso}`);
  lines.push(`To:   ${second.iso}`);
  lines.push("");
  lines.push(`Difference:`);
  lines.push(`  ${years} years`);
  lines.push(`  ${months} months`);
  lines.push(`  ${weeks} weeks`);
  lines.push(`  ${days} days`);
  lines.push(`  ${hours} hours`);
  lines.push(`  ${minutes} minutes`);
  lines.push(`  ${seconds} seconds`);

  return {
    output: lines.join("\n"),
    original: first.iso,
    modified: second.iso,
    days,
    weeks,
    months,
    years,
    hours,
    minutes,
    seconds,
  };
}

export const dateDifference = defineTool({
  meta: {
    id: "datetime/date-difference",
    name: "Date Difference",
    description:
      "Free online date difference calculator — compute the gap between two dates in years, months, weeks, and days instantly in your browser. No data is stored. Also shows hours, minutes, and seconds.",
    category: "datetime",
    subgroup: "Date Calculation",
    tier: ToolTier.CLIENT,
    keywords: ["date", "difference", "between", "days", "calculate"],
    examples: [
      {
        title: "Days Between Dates",
        description: "Calculate the difference between two project milestones",
        input: { input1: "2025-01-15", input2: "2025-06-30" },
        output:
          "From: 2025-01-15T00:00:00.000Z\nTo:   2025-06-30T00:00:00.000Z\n\nDifference:\n  0.45 years\n  5.45 months\n  23 weeks\n  166 days\n  3984 hours\n  239040 minutes\n  14342400 seconds",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
