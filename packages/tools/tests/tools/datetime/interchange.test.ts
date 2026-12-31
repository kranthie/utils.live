import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { icalGenerator } from "../../../src/tools/datetime/ical-generator";
import { icalParser } from "../../../src/tools/datetime/ical-parser";
import { vcardGenerator } from "../../../src/tools/datetime/vcard-generator";
import { vcardParser } from "../../../src/tools/datetime/vcard-parser";

function checkLines(text: string): void {
  expect(text.endsWith("\r\n")).toBe(true);
  expect(text).toContain("\r\n ");
  for (const line of text.split("\r\n")) {
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(line).not.toMatch(/[\r\n]/);
  }
}

describe("calendar exchange", () => {
  it("round trips folded Unicode, escaped separators, literal escapes and property-like text", async () => {
    const title = "Planning, Q2; 東京🌍".repeat(8) + "\nBEGIN:VEVENT";
    const description = "Bring C:\\notes and \\n tags.\r\nLOCATION:Other";
    const location = "Hall B; café, 2F";
    const event = await executeTool<{ output: string }>(icalGenerator, {
      title,
      location,
      description,
      startDate: "2026-01-03T01:30:00+05:30",
    });
    if (!event.success) throw new Error(event.error.message);
    const input = event.data.output;
    checkLines(input);
    expect(input).not.toContain("\r\nLOCATION:Other");
    expect(input).toContain("SUMMARY:Planning\\, Q2\\;");
    expect(await executeTool(icalParser, { input })).toMatchObject({
      data: {
        events: [
          {
            summary: title,
            location,
            description: description.replace("\r\n", "\n"),
            start: "2026-01-02T20:00:00Z",
            end: "2026-01-02T21:00:00Z",
          },
        ],
      },
    });
  });
  it("uses the next date for an all-day event's exclusive end", async () => {
    const result = await executeTool<{ output: string }>(icalGenerator, {
      allDay: true,
      startDate: "2024-02-29T00:00:00+09:00",
    });
    if (!result.success) throw new Error(result.error.message);
    expect(
      await executeTool(icalParser, { input: result.data.output })
    ).toMatchObject({
      data: { events: [{ start: "2024-02-29", end: "2024-03-01" }] },
    });
  });
  it.each([
    { startDate: "2025-02-29" },
    { startDate: "2025-01-03", endDate: "2025-01-02" },
    { startDate: "2025-01-03", endDate: "2025-01-03", allDay: true },
    { startDate: "2025-01-03T10:00:00Z", endDate: "2025-01-03T10:00:00.001Z" },
  ])("rejects invalid or empty intervals %j", async (data) => {
    expect(await executeTool(icalGenerator, data)).toMatchObject({
      success: false,
    });
  });
  it("preserves zone identifiers and floating times without inventing UTC", async () => {
    const input = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      'DTSTART;TZID="America/New_York":20260410T093000',
      "DTEND:20260410T103000",
      "SUMMARY;LANGUAGE=en:Check: room 12",
      "DESCRIPTION:Original",
      "\t\\n text",
      "BEGIN:VALARM",
      "DESCRIPTION:alarm",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n");
    expect(await executeTool(icalParser, { input })).toMatchObject({
      data: {
        events: [
          {
            summary: "Check: room 12",
            description: "Original\n text",
            start: "2026-04-10T09:30:00 [America/New_York]",
            end: "2026-04-10T10:30:00",
          },
        ],
      },
    });
  });
  it.each(["DTSTART:20230229", "DTSTART:20250710T240000Z", "DTSTART:garbage"])(
    "rejects malformed dates %s",
    async (field) => {
      const input = [
        "BEGIN:VCALENDAR",
        "BEGIN:VEVENT",
        field,
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\n");
      expect(await executeTool(icalParser, { input })).toMatchObject({
        success: false,
      });
    }
  );
});

describe("contact exchange", () => {
  it("keeps multiline values inside one contact and one property", async () => {
    const firstName = "Rémi; A";
    const lastName = "山本, Jr.";
    const title = "Field 📡".repeat(20);
    const organization = "Cafe\\n; Lab, Inc";
    const card = await executeTool<{ output: string }>(vcardGenerator, {
      firstName,
      lastName,
      organization,
      title,
      email: "a@example.com",
      phone: "+123",
      address: "Unit 5; London, UK",
      note: "BEGIN:VCARD\r\nTEL:more\rEMAIL:other\nEND:VCARD",
    });
    if (!card.success) throw new Error(card.error.message);
    const input = card.data.output;
    checkLines(input);
    expect(input).toContain("ADR;TYPE=HOME:;;Unit 5\\; London\\, UK;");
    expect(input).not.toContain("\r\nTEL:more");
    expect(await executeTool(vcardParser, { input })).toMatchObject({
      data: {
        contacts: [
          {
            name: firstName + " " + lastName,
            title,
            organization,
            email: "a@example.com",
            phone: "+123",
          },
        ],
      },
    });
  });
  it("matches grouped fields and retains repeated addresses and phones", async () => {
    const input = [
      "begin:vcard",
      "N:Doe\\;Lee;Jane;M;Dr.;",
      "item1.email;type=home:home@example.com",
      "EMAIL:work@example.com",
      "tel:123",
      "TEL:456",
      "NOTE:EMAIL:other",
      "TITLE:HOTEL",
      "end:vcard",
    ].join("\n");
    expect(await executeTool(vcardParser, { input })).toMatchObject({
      data: {
        contacts: [
          {
            name: "Dr. Jane M Doe;Lee",
            email: "home@example.com, work@example.com",
            phone: "123, 456",
            title: "HOTEL",
          },
        ],
      },
    });
  });
  it("rejects multiline websites and truncated records", async () => {
    expect(
      await executeTool(vcardGenerator, {
        website: "https://example.com\r\nTEL:123",
      })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(vcardParser, { input: "BEGIN:VCARD\nFN:Partial" })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(icalParser, {
        input: "BEGIN:VCALENDAR\nBEGIN:VEVENT\nEND:VCALENDAR",
      })
    ).toMatchObject({ success: false });
  });
});
