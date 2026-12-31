import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { decodeText, readRecords } from "./content-lines";
import { validateCivilDate } from "./calendar-date";

const inputSchema = z.object({
  input: z.string().describe("iCalendar (.ics) file content"),
});

const outputSchema = z.object({
  output: z.string().describe("Parsed calendar information"),
  events: z
    .array(
      z.object({
        summary: z.string(),
        start: z.string(),
        end: z.string(),
        description: z.string(),
        location: z.string(),
      })
    )
    .describe("Parsed events"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function parseICalDate(value: string, params: string): string {
  const parts = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/i.exec(
    value.trim()
  );
  if (!parts)
    throw new Error(
      "Invalid calendar date. Use YYYYMMDD or YYYYMMDDTHHMMSS with an optional Z."
    );
  const [, year, month, day, hour, minute, second, utc] = parts;
  validateCivilDate(Number(year), Number(month), Number(day));
  const calendar = [year, month, day].join("-");
  const kind = /;VALUE=(?:"([^"]+)"|([^;]+))/i.exec(params);
  const type = (kind?.[1] ?? kind?.[2])?.toUpperCase();
  if (type && type !== (hour ? "DATE-TIME" : "DATE"))
    throw new Error(
      "The event value does not match its declared date or date-time type."
    );
  const match = /;TZID=(?:"([^"]+)"|([^;]+))/i.exec(params);
  const zone = match?.[1] ?? match?.[2];
  if (zone && (!hour || utc))
    throw new Error("A TZID needs a local date-time without a trailing Z.");
  if (!hour) return calendar;
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second) > 60)
    throw new Error("Invalid calendar time.");
  const time = [hour, minute, second].join(":");
  return calendar + "T" + time + (utc ? "Z" : zone ? " [" + zone + "]" : "");
}

function execute(input: Input): Output {
  const content = input.input.trim();
  if (!content) throw new Error("Input cannot be empty");
  const events = readRecords(content, "VEVENT").map((fields) => {
    const event = {
      summary: "",
      start: "",
      end: "",
      description: "",
      location: "",
    };
    for (const { name, value, params } of fields) {
      if (
        (name === "DTSTART" && event.start) ||
        (name === "DTEND" && event.end)
      )
        throw new Error(
          "An event has more than one " + name + ". Use one value per event."
        );
      if (name === "SUMMARY") event.summary = decodeText(value);
      else if (name === "DTSTART") event.start = parseICalDate(value, params);
      else if (name === "DTEND") event.end = parseICalDate(value, params);
      else if (name === "DESCRIPTION") event.description = decodeText(value);
      else if (name === "LOCATION") event.location = decodeText(value);
    }
    const { start, end } = event;
    if (start && end) {
      const allDay = start.length === 10;
      if (allDay !== (end.length === 10))
        throw new Error("Use matching date types for DTSTART and DTEND.");
      // The parser preserves named and floating times without inventing an
      // offset. Compare only unambiguous UTC pairs or whole calendar dates.
      if (
        (allDay || (start.endsWith("Z") && end.endsWith("Z"))) &&
        end <= start
      )
        throw new Error(
          "DTEND must be later than DTSTART. The end of an all-day event is exclusive."
        );
    }
    return event;
  });

  const lines: string[] = [];
  lines.push(`Found ${events.length} event(s)`);
  lines.push("");

  for (const event of events) {
    lines.push(`Title: ${event.summary || "(untitled)"}`);
    lines.push(`Start: ${event.start}`);
    lines.push(`End: ${event.end}`);
    if (event.location) lines.push(`Location: ${event.location}`);
    if (event.description) lines.push(`Description: ${event.description}`);
    lines.push("");
  }

  return { output: lines.join("\n"), events };
}

export const icalParser = defineTool({
  meta: {
    id: "datetime/ical-parser",
    name: "iCal Parser",
    description:
      "Free online iCal parser — parse .ics iCalendar file content into event details instantly in your browser. No data is stored. Extracts title, dates, location, and description.",
    category: "datetime",
    subgroup: "Calendar",
    tier: ToolTier.CLIENT,
    keywords: ["ical", "ics", "parse", "calendar", "event"],
    examples: [
      {
        title: "Parse iCal Event",
        description: "Parse an iCalendar file to extract event details",
        input:
          "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Team Standup\r\nDTSTART:20250315T090000Z\r\nDTEND:20250315T091500Z\r\nLOCATION:Zoom\r\nEND:VEVENT\r\nEND:VCALENDAR",
        output:
          "Found 1 event(s)\n\nTitle: Team Standup\nStart: 2025-03-15T09:00:00Z\nEnd: 2025-03-15T09:15:00Z\nLocation: Zoom\n",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
