import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z
    .string()
    .describe(
      "ISO date/time in the source zone, a timestamp, or an instant with an explicit offset"
    ),
});

const optionsSchema = z.object({
  fromTimezone: z
    .string()
    .default("UTC")
    .describe("Source timezone (IANA name, e.g., America/New_York)"),
  repeatedTime: z
    .enum(["ask", "earlier", "later"])
    .default("ask")
    .describe("Occurrence when a local time repeats"),
  toTimezone: z
    .string()
    .default("America/New_York")
    .describe("Target timezone"),
});

const outputSchema = z.object({
  output: z.string().describe("Converted time"),
  from: z.string().describe("Time in source timezone"),
  to: z.string().describe("Time in target timezone"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

function formatInTimezone(date: Date, tz: string): string {
  try {
    return date.toLocaleString("en-US", {
      timeZone: tz,
      dateStyle: "full",
      timeStyle: "long",
    });
  } catch {
    throw new Error(`Invalid timezone: ${tz}`);
  }
}

// Look up the actual IANA offset, including fractional hours and historical seconds.
function offsetAt(format: Intl.DateTimeFormat, time: number): number {
  const label = format
    .formatToParts(time)
    .find((part) => part.type === "timeZoneName")?.value;
  if (label === "GMT") return 0;
  const match = /^GMT([+-])(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(label ?? "");
  if (!match)
    throw new Error("The browser could not resolve the zone's UTC offset.");
  const seconds =
    Number(match[2]) * 3600 + Number(match[3]) * 60 + Number(match[4] ?? 0);
  return (match[1] === "-" ? -1 : 1) * seconds * 1000;
}

function parseTime(
  value: string,
  zone: string,
  occurrence: Options["repeatedTime"]
): Date {
  if (/^[+-]?\d+(?:\.\d+)?$/.test(value)) {
    const timestamp = Number(value);
    return new Date(
      Math.abs(timestamp) < 4102444800 ? timestamp * 1000 : timestamp
    );
  }

  // An explicit offset already identifies the instant. An offset-free time needs the source zone.
  if (
    /(?:Z|[+-]\d{2}:?\d{2}|\b(?:UTC|GMT|[ECMP][DS]T))(?:\s*\([^)]*\))?$/i.test(
      value
    )
  ) {
    return new Date(value);
  }

  const iso =
    /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?))?$/i.exec(
      value
    );
  const wall = Date.parse(
    iso ? `${iso[1]}T${iso[2] ?? "00:00"}Z` : `${value} UTC`
  );
  if (
    !Number.isFinite(wall) ||
    (iso && new Date(wall).toISOString().slice(0, 10) !== iso[1])
  ) {
    throw new Error(
      "Enter a valid date and time, for example 2026-01-15T09:00."
    );
  }
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    timeZoneName: "longOffset",
  });
  // Probe both sides of nearby clock changes, then verify each candidate against the zone.
  const day = 86_400_000;
  const offsets = new Set([
    offsetAt(format, wall - day),
    offsetAt(format, wall),
    offsetAt(format, wall + day),
  ]);
  const instants = [...offsets]
    .map((offset) => wall - offset)
    .filter((time) => time + offsetAt(format, time) === wall)
    .sort((a, b) => a - b);
  if (!instants.length)
    throw new Error(
      `This local time does not exist in ${zone} because the clock moved forward.`
    );
  if (instants.length > 1 && occurrence === "ask") {
    throw new Error(
      `This local time occurs twice in ${zone}. Select the earlier or later occurrence, or include a UTC offset.`
    );
  }
  return new Date((occurrence === "later" ? instants.at(-1) : instants[0])!);
}

function execute(input: Input, options?: Options): Output {
  const str = input.input.trim();
  if (!str) throw new Error("Input cannot be empty");

  const fromTz = options?.fromTimezone ?? "UTC";
  const toTz = options?.toTimezone ?? "America/New_York";

  const date = parseTime(str, fromTz, options?.repeatedTime ?? "ask");

  if (isNaN(date.getTime())) {
    throw new Error("Unable to parse input as a date");
  }

  const fromStr = formatInTimezone(date, fromTz);
  const toStr = formatInTimezone(date, toTz);

  const lines: string[] = [];
  lines.push(`From (${fromTz}): ${fromStr}`);
  lines.push(`To (${toTz}):     ${toStr}`);

  return { output: lines.join("\n"), from: fromStr, to: toStr };
}

export const timezoneConverter = defineTool({
  meta: {
    id: "datetime/timezone-converter",
    name: "Timezone Converter",
    description:
      "Free online timezone converter — convert dates and times between IANA timezones instantly in your browser. No data is stored. Supports all major world timezones with full date formatting.",
    category: "datetime",
    subgroup: "Date Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["timezone", "convert", "time", "zone", "iana"],
    examples: [
      {
        title: "UTC to New York",
        description: "Convert a UTC time to America/New_York timezone",
        input: "2025-03-15T14:00:00Z",
        output:
          "From (UTC): Saturday, March 15, 2025 at 2:00:00 PM UTC\nTo (America/New_York):     Saturday, March 15, 2025 at 10:00:00 AM EDT",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
