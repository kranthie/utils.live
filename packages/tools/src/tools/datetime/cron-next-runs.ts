import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { offsetAt } from "./timezone-offset";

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
  timeZone: z
    .string()
    .default("")
    .describe(
      "IANA time zone, e.g. America/New_York. Leave blank for your local zone."
    ),
  startAfter: z
    .string()
    .default("")
    .describe(
      "Exclusive starting instant, e.g. 2028-01-01T00:00:00Z. Leave blank to start now."
    ),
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

const dayMs = 86_400_000;
const gregorianCycleDays = 146_097;

function startInstant(value: string): number {
  if (!value) return Date.now();
  const match =
    /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/i.exec(
      value
    );
  const instant = Date.parse(value);
  const day = Date.parse(`${match?.[1]}T00:00:00Z`);
  if (
    !match ||
    !Number.isFinite(instant) ||
    !Number.isFinite(day) ||
    new Date(day).toISOString().slice(0, 10) !== match[1]
  ) {
    throw new Error(
      "Enter an ISO starting instant with Z or a UTC offset, e.g. 2028-01-01T00:00:00Z."
    );
  }
  return instant;
}

/** Look for matching calendar days before resolving wall-clock times against the zone. */
function upcomingRuns(
  after: number,
  count: number,
  zone: Intl.DateTimeFormat,
  times: number[],
  matchesDay: (day: Date) => boolean
): number[] {
  const results: number[] = [];
  // The Gregorian date/weekday pattern repeats every 400 years. Include adjacent local
  // dates because a UTC instant may have a different date on either side of midnight.
  const horizon = after + gregorianCycleDays * dayMs;
  const firstDay = Math.floor(after / dayMs) * dayMs - dayMs;
  const day = new Date(firstDay);
  for (let wall = firstDay; wall < horizon + dayMs; wall += dayMs) {
    // Even the largest civil offset cannot bring a later date ahead of our final run.
    if (results.length === count && wall - dayMs >= results[count - 1]!) break;
    day.setTime(wall);
    if (!matchesDay(day)) continue;

    // Across a clock change a matching wall minute may map to zero, one or two instants.
    const offsets = new Set(
      [-1, 0, 1, 2].map((d) => offsetAt(zone, wall + d * dayMs))
    );
    for (const offset of offsets) {
      let found = 0;
      for (const time of times) {
        const instant = wall + time - offset;
        if (instant <= after || instant > horizon) continue;
        if (offsets.size > 1 && offsetAt(zone, instant) !== offset) continue;
        results.push(instant);
        if (++found === count) break;
      }
    }
    results.sort((a, b) => a - b);
    if (results.length > count) results.length = count;
  }
  return results;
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
  const timeZone =
    options?.timeZone?.trim() ||
    Intl.DateTimeFormat().resolvedOptions().timeZone;
  let zone: Intl.DateTimeFormat;
  try {
    zone = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    });
  } catch {
    throw new Error("Enter a valid IANA time zone, e.g. America/New_York.");
  }
  const after = startInstant(options?.startAfter?.trim() ?? "");
  const times = [...hours]
    .flatMap((hour) =>
      [...minutes].map((minute) => (hour * 60 + minute) * 60_000)
    )
    .sort((a, b) => a - b);
  const runs = upcomingRuns(after, count, zone, times, (day) => {
    if (!months.has(day.getUTCMonth() + 1)) return false;
    const dom = daysOfMonth.has(day.getUTCDate());
    const dow = daysOfWeek.has(day.getUTCDay());
    return bothDaysRestricted ? dom || dow : dom && dow;
  });
  const results = runs.map((time) => new Date(time).toISOString());
  const lines = [
    `Cron: ${expr}`,
    `Numeric five-field Unix cron · ${zone.resolvedOptions().timeZone}`,
    `Starting after ${new Date(after).toISOString()}`,
    "Clock changes skip missing local times and include both occurrences of repeated times.",
    `Next ${results.length} execution times:`,
    "",
    ...runs.map(
      (time, i) => `  ${i + 1}. ${zone.format(time)} · ${results[i]}`
    ),
  ];
  if (runs.length < count) {
    lines.push(
      "No further matching instants within the 400-year search window."
    );
  }

  return { output: lines.join("\n"), nextRuns: results };
}

export const cronNextRuns = defineTool({
  meta: {
    id: "datetime/cron-next-runs",
    name: "Cron Next Runs",
    description:
      "Preview numeric five-field Unix cron in an IANA time zone from a chosen starting instant. Compare local and UTC times across clock changes.",
    category: "datetime",
    subgroup: "Cron & Scheduling",
    tier: ToolTier.CLIENT,
    keywords: ["cron", "next", "run", "schedule", "execution"],
    examples: [
      {
        title: "Hourly Job Next Runs",
        description: "Show next 5 execution times for an hourly cron job",
        input: "0 * * * *",
        options: { count: 5 },
        outputKind: "variable",
        output:
          "Cron: 0 * * * *\nNumeric five-field Unix cron · UTC\nStarting after 2026-01-15T12:00:00.000Z\nClock changes skip missing local times and include both occurrences of repeated times.\nNext 5 execution times:\n\n  1. 01/15/2026, 13:00 GMT+00:00 · 2026-01-15T13:00:00.000Z\n  2. 01/15/2026, 14:00 GMT+00:00 · 2026-01-15T14:00:00.000Z\n  3. 01/15/2026, 15:00 GMT+00:00 · 2026-01-15T15:00:00.000Z\n  4. 01/15/2026, 16:00 GMT+00:00 · 2026-01-15T16:00:00.000Z\n  5. 01/15/2026, 17:00 GMT+00:00 · 2026-01-15T17:00:00.000Z",
      },
      {
        title: "A repeated local time",
        description:
          "See both occurrences of 1:30 AM when New York clocks move back.",
        input: "30 1 * * *",
        options: {
          count: 2,
          timeZone: "America/New_York",
          startAfter: "2026-11-01T00:00:00Z",
        },
        output:
          "Cron: 30 1 * * *\nNumeric five-field Unix cron · America/New_York\nStarting after 2026-11-01T00:00:00.000Z\nClock changes skip missing local times and include both occurrences of repeated times.\nNext 2 execution times:\n\n  1. 11/01/2026, 01:30 GMT-04:00 · 2026-11-01T05:30:00.000Z\n  2. 11/01/2026, 01:30 GMT-05:00 · 2026-11-01T06:30:00.000Z",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
