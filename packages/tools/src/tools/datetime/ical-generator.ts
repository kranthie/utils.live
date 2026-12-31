import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { escapeText, serializeLines } from "./content-lines";
import { parseEpochInstant } from "./epoch-instant";

const inputSchema = z.object({
  title: z.string().default("Meeting").describe("Event title"),
  startDate: z
    .string()
    .default("")
    .describe(
      "Use YYYY-MM-DD for all-day events. A clock without an offset uses the local zone. Include an offset such as 2026-11-01T01:30-05:00 for repeated times."
    ),
  endDate: z
    .string()
    .default("")
    .describe(
      "Exclusive end date. Leave blank for one hour, or one day for all-day events."
    ),
  description: z.string().default("").describe("Event description"),
  location: z.string().default("").describe("Event location"),
  allDay: z.boolean().default(false).describe("All-day event"),
});

const outputSchema = z.object({
  output: z.string().describe("iCalendar (.ics) file content"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function formatICalDate(date: Date, allDay: boolean): string {
  if (allDay) return date.toISOString().slice(0, 10).replaceAll("-", "");
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function eventDate(value: string, fallback: Date, allDay: boolean): Date {
  const raw = value.trim();
  const calendar =
    /^(\d{4}-\d{2}-\d{2})(?:[T ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?)?$/i.exec(
      raw
    );
  if (raw && !calendar)
    throw new Error("Invalid event date. Use YYYY-MM-DD or an ISO timestamp.");
  // All-day values preserve the written day. Timed meetings go through
  // explicit resolution of gaps and repeated local clocks before UTC export.
  const result = calendar
    ? parseEpochInstant(allDay ? calendar[1]! : raw.replace(" ", "T")).date
    : fallback;
  if (result.getUTCFullYear() < 0 || result.getUTCFullYear() > 9999)
    throw new Error("Use a four-digit event year.");
  if (allDay) result.setUTCHours(0, 0, 0, 0);
  else result.setUTCMilliseconds(0);
  return result;
}

function execute(input: Input): Output {
  const now = new Date();
  const startDate = eventDate(
    input.startDate,
    new Date(now.getTime() + 86400000),
    input.allDay
  );
  const endDate = eventDate(
    input.endDate,
    new Date(startDate.getTime() + (input.allDay ? 86400000 : 3600000)),
    input.allDay
  );
  if (endDate <= startDate)
    throw new Error(
      input.allDay
        ? "For all-day events, use the first day after the event as the end date."
        : "The end must be later than the start, in whole seconds."
    );

  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}@utils.live`;
  const stamp = formatICalDate(now, false);

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//utils.live//Calendar//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
  ];

  if (input.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${formatICalDate(startDate, true)}`);
    lines.push(`DTEND;VALUE=DATE:${formatICalDate(endDate, true)}`);
  } else {
    lines.push(`DTSTART:${formatICalDate(startDate, false)}`);
    lines.push(`DTEND:${formatICalDate(endDate, false)}`);
  }

  lines.push(`SUMMARY:${escapeText(input.title)}`);
  if (input.description)
    lines.push(`DESCRIPTION:${escapeText(input.description)}`);
  if (input.location) lines.push(`LOCATION:${escapeText(input.location)}`);
  lines.push("END:VEVENT");
  lines.push("END:VCALENDAR");

  return { output: serializeLines(lines) };
}

export const icalGenerator = defineTool({
  meta: {
    id: "datetime/ical-generator",
    name: "iCal Generator",
    description:
      "Free online iCal generator — create .ics calendar file content for events instantly in your browser. No data is stored. Supports all-day events, descriptions, and locations.",
    category: "datetime",
    subgroup: "Calendar",
    tier: ToolTier.CLIENT,
    keywords: ["ical", "ics", "calendar", "event", "generate"],
    ui: { downloadFormat: "ics" },
    examples: [
      {
        title: "Team Meeting Event",
        description: "Create an iCal event for a team meeting",
        input: {
          title: "Sprint Planning",
          startDate: "2025-03-15T10:00:00Z",
          endDate: "2025-03-15T11:00:00Z",
          description: "Weekly sprint planning session",
          location: "Conference Room B",
          allDay: false,
        },
        outputKind: "variable",
        output:
          "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//utils.live//Calendar//EN\r\nBEGIN:VEVENT\r\nUID:1768478400000-demo@utils.live\r\nDTSTAMP:20260115T120000Z\r\nDTSTART:20250315T100000Z\r\nDTEND:20250315T110000Z\r\nSUMMARY:Sprint Planning\r\nDESCRIPTION:Weekly sprint planning session\r\nLOCATION:Conference Room B\r\nEND:VEVENT\r\nEND:VCALENDAR",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
