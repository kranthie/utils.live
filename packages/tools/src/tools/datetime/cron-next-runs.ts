import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z
    .string()
    .describe(
      "Numeric five-field Unix cron (minute, hour, day of month, month, weekday). Use * for any value."
    ),
});

const optionsSchema = z.object({
  count: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10)
    .describe("Number of next runs to show"),
});

const outputSchema = z.object({
  output: z.string().describe("Next execution times"),
  nextRuns: z.array(z.string()).describe("Array of ISO date strings"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

function parseField(field: string, min: number, max: number): Set<number> {
  const values = new Set<number>();

  for (const part of field.split(",")) {
    const match = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(part);
    if (!match || (match[1] === "*" && match[2])) {
      throw new Error(
        `Invalid cron field '${field}'. Use numbers, *, lists, ranges or positive steps.`
      );
    }
    const start = match[1] === "*" ? min : Number(match[1]);
    const end = match[2]
      ? Number(match[2])
      : match[1] === "*" || match[3]
        ? max
        : start;
    const step = Number(match[3] ?? 1);
    if (
      start < min ||
      end > max ||
      end < start ||
      !Number.isSafeInteger(step) ||
      step < 1
    ) {
      throw new Error(
        `Invalid cron field '${field}'. Use values from ${min} to ${max}, ascending ranges and positive steps.`
      );
    }
    for (let i = start; i <= end; i += step) values.add(i);
  }

  return values;
}

function execute(input: Input, options?: Options): Output {
  const expr = input.input.trim();
  const count = options?.count ?? 10;

  const fields = expr.split(/\s+/);
  if (fields.length !== 5) {
    throw new Error("Cron expression must have exactly 5 fields");
  }

  const minutes = parseField(fields[0]!, 0, 59);
  const hours = parseField(fields[1]!, 0, 23);
  const daysOfMonth = parseField(fields[2]!, 1, 31);
  const months = parseField(fields[3]!, 1, 12);
  const daysOfWeek = parseField(fields[4]!, 0, 7);
  // 7 is an alias for Sunday (0) used by some cron implementations
  if (daysOfWeek.has(7)) daysOfWeek.add(0);

  // Unix cron uses OR when both day fields are restricted and AND when either starts with *.
  const bothDaysRestricted =
    !fields[2]!.startsWith("*") && !fields[4]!.startsWith("*");
  const results: string[] = [];
  const current = new Date();
  current.setTime(Math.floor(current.getTime() / 60_000) * 60_000 + 60_000);

  const maxIterations = 525960; // Max ~1 year of minutes
  let iterations = 0;

  while (results.length < count && iterations < maxIterations) {
    iterations++;
    const m = current.getMonth() + 1;
    const dom = current.getDate();
    const dow = current.getDay();
    const h = current.getHours();
    const min = current.getMinutes();

    const dayMatches = bothDaysRestricted
      ? daysOfMonth.has(dom) || daysOfWeek.has(dow)
      : daysOfMonth.has(dom) && daysOfWeek.has(dow);
    if (months.has(m) && dayMatches && hours.has(h) && minutes.has(min)) {
      results.push(current.toISOString());
    }

    current.setTime(current.getTime() + 60_000);
  }

  const lines: string[] = [];
  lines.push(`Cron: ${expr}`);
  lines.push(
    `Numeric five-field Unix cron · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`
  );
  lines.push(`Next ${results.length} execution times:`);
  lines.push("");
  results.forEach((r, i) => {
    const d = new Date(r);
    lines.push(
      `  ${i + 1}. ${d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}`
    );
  });

  if (results.length === 0) {
    lines.push("  No execution times found within the next year.");
  }

  return { output: lines.join("\n"), nextRuns: results };
}

export const cronNextRuns = defineTool({
  meta: {
    id: "datetime/cron-next-runs",
    name: "Cron Next Runs",
    description:
      "Preview upcoming runs for numeric five-field Unix cron in your local time zone. When both day fields are restricted, either can match.",
    category: "datetime",
    subgroup: "Cron & Scheduling",
    tier: ToolTier.CLIENT,
    keywords: ["cron", "next", "run", "schedule", "execution"],
    examples: [
      {
        title: "Hourly Job Next Runs",
        description: "Show next 5 execution times for an hourly cron job",
        input: "0 * * * *",
        output: "(Next run times — varies based on current date and time)",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
