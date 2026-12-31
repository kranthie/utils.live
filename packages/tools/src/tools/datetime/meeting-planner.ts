import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { offsetAt } from "./timezone-offset";

const inputSchema = z.object({
  timezones: z
    .string()
    .default("America/New_York,Europe/London,Asia/Tokyo")
    .describe("Comma-separated IANA timezone names"),
  businessStart: z
    .number()
    .int()
    .min(0)
    .max(23)
    .default(9)
    .describe("Business hours start (0-23)"),
  businessEnd: z
    .number()
    .int()
    .min(0)
    .max(23)
    .default(17)
    .describe("Business hours end (0-23)"),
});

const outputSchema = z.object({
  output: z.string().describe("Meeting planner results"),
  overlappingHours: z
    .array(z.string())
    .describe(
      "UTC start times at hourly intervals inside the overlap, including partial hours"
    ),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const dayMinutes = 1440;

function localMinute(utc: number, offset: number): number {
  return (((utc + offset) % dayMinutes) + dayMinutes) % dayMinutes;
}

function clock(minutes: number): string {
  return (
    String(Math.floor(minutes / 60)).padStart(2, "0") +
    ":" +
    String(minutes % 60).padStart(2, "0")
  );
}

function execute(input: Input): Output {
  if (input.businessStart === input.businessEnd)
    throw new Error("Use different start and end hours.");
  const tzNames = input.timezones
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  if (tzNames.length < 2) {
    throw new Error("Please provide at least 2 timezones");
  }

  const now = Date.now();
  const offsets = tzNames.map((name) => {
    try {
      const format = new Intl.DateTimeFormat("en-US", {
        timeZone: name,
        timeZoneName: "longOffset",
      });
      return { name, offset: offsetAt(format, now) / 60000 };
    } catch {
      throw new Error("Invalid timezone: " + name);
    }
  });
  const start = input.businessStart * 60;
  const end = input.businessEnd * 60;
  const windows: Array<{ start: number; end: number }> = [];
  for (let utc = 0; utc < dayMinutes; utc++) {
    const open = offsets.every(({ offset }) => {
      const minute = localMinute(utc, offset);
      return start < end
        ? minute >= start && minute < end
        : minute >= start || minute < end;
    });
    if (!open) continue;
    const last = windows.at(-1);
    if (last?.end === utc) last.end++;
    else windows.push({ start: utc, end: utc + 1 });
  }
  const overlapping: string[] = [];
  for (const window of windows) {
    for (let minute = window.start; minute < window.end; minute += 60)
      overlapping.push(clock(minute) + " UTC");
  }

  const lines: string[] = [];
  lines.push("=== Meeting Planner ===");
  lines.push(
    `Business hours: ${input.businessStart}:00 - ${input.businessEnd}:00 local`
  );
  lines.push("");

  for (const { name, offset } of offsets) {
    const prefix = offset < 0 ? "-" : "+";
    const from = clock(localMinute(start, -offset));
    const to = clock(localMinute(end, -offset));
    lines.push(
      name.padEnd(25) +
        " UTC" +
        prefix +
        clock(Math.abs(offset)) +
        " | Business: " +
        from +
        " - " +
        to +
        " UTC"
    );
  }
  lines.push("");
  if (windows.length) {
    lines.push("Common availability at current offsets (end exclusive):");
    for (const window of windows) {
      lines.push(clock(window.start) + " - " + clock(window.end) + " UTC");
      for (const { name, offset } of offsets) {
        const from = clock(localMinute(window.start, offset));
        const to = clock(localMinute(window.end, offset));
        lines.push("  " + name.padEnd(25) + " " + from + " - " + to);
      }
    }
  } else {
    lines.push("No overlapping business hours found.");
    lines.push("Consider adjusting business hours or scheduling across days.");
  }

  return { output: lines.join("\n"), overlappingHours: overlapping };
}

export const meetingPlanner = defineTool({
  meta: {
    id: "datetime/meeting-planner",
    name: "Meeting Planner",
    description:
      "Free online meeting planner — find overlapping business hours between timezones instantly in your browser. No data is stored. Compares multiple IANA timezones and shows common availability windows.",
    category: "datetime",
    subgroup: "Time Tools",
    tier: ToolTier.CLIENT,
    keywords: ["meeting", "planner", "timezone", "overlap", "schedule"],
    examples: [
      {
        title: "US-Europe-Asia Meeting",
        description:
          "Find overlapping business hours between New York, London, and Tokyo",
        input: {
          timezones: "America/New_York,Europe/London,Asia/Tokyo",
          businessStart: 9,
          businessEnd: 17,
        },
        outputKind: "variable",
        output:
          "=== Meeting Planner ===\nBusiness hours: 9:00 - 17:00 local\n\nAmerica/New_York          UTC-5 | Business: 14:00 - 22:00 UTC\nEurope/London             UTC+0 | Business: 09:00 - 17:00 UTC\nAsia/Tokyo                UTC+9 | Business: 00:00 - 08:00 UTC\n\nNo overlapping business hours found.\nConsider adjusting business hours or scheduling across days.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
