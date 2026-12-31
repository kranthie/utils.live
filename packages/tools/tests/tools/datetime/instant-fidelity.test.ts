import { describe, it, expect, vi } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { ageCalculator } from "../../../src/tools/datetime/age-calculator";
import { cronNextRuns } from "../../../src/tools/datetime/cron-next-runs";
import { dateAddSubtract } from "../../../src/tools/datetime/date-add-subtract";
import { dateDifference } from "../../../src/tools/datetime/date-difference";
import { dateParser } from "../../../src/tools/datetime/date-parser";
import { dateRangeGenerator } from "../../../src/tools/datetime/date-range-generator";
import { excelDateConverter } from "../../../src/tools/datetime/excel-date-converter";
import { icalGenerator } from "../../../src/tools/datetime/ical-generator";
import { icalParser } from "../../../src/tools/datetime/ical-parser";
import { iso8601Converter } from "../../../src/tools/datetime/iso8601-converter";
import { julianDayConverter } from "../../../src/tools/datetime/julian-day-converter";
import { timezoneConverter } from "../../../src/tools/datetime/timezone-converter";
import { utcConverter } from "../../../src/tools/datetime/utc-converter";

describe("Exact instants and calendar boundaries", () => {
  it("keeps the final nanosecond before the epoch through ISO formatting and parsing", async () => {
    const input = "1969-12-31T20:29:59.999999999-03:30";
    const iso = "1969-12-31T23:59:59.999999999Z";
    expect(await executeTool(iso8601Converter, { input })).toMatchObject({
      success: true,
      data: { full: iso, week: "1970-W01", ordinal: "1969-365" },
    });
    expect(await executeTool(dateParser, { input })).toMatchObject({
      success: true,
      data: { iso, timestamp: -1 },
    });
    for (const tool of [timezoneConverter, utcConverter]) {
      expect(await executeTool(tool, { input })).toMatchObject({
        success: true,
        data: { iso },
      });
    }
  });
  it("computes a finite ordinal even if January 1 precedes the first supported instant", async () => {
    expect(
      await executeTool(iso8601Converter, { input: "-271821-04-20T00:00:00Z" })
    ).toMatchObject({
      success: true,
      data: { week: "-271821-W16", ordinal: "-271821-110" },
    });
  });
  it("performs valid arithmetic without stepping outside the supported Date interval", async () => {
    expect(
      await executeTool(
        dateAddSubtract,
        { input: "-271821-04-20T00:00:00Z" },
        { days: 1 }
      )
    ).toMatchObject({
      success: true,
      data: { result: "-271821-04-21T00:00:00.000Z" },
    });
    const endpoint = "+275760-09-13";
    expect(
      await executeTool(dateRangeGenerator, {
        startDate: endpoint,
        endDate: endpoint,
        step: "month",
      })
    ).toMatchObject({
      success: true,
      data: { count: 1, output: endpoint },
    });
  });
  it("subtracts nanoseconds before flooring the absolute difference", async () => {
    const start = "2026-01-01T00:00:00.000000001Z";
    const end = "2026-01-01T00:00:01.000Z";
    for (const [input1, input2] of [
      [start, end],
      [end, start],
    ]) {
      expect(
        await executeTool(dateDifference, { input1, input2 })
      ).toMatchObject({
        success: true,
        data: { original: input1, modified: input2, seconds: 0 },
      });
    }
  });
  it("carries fractional precision across calendar and elapsed time adjustments", async () => {
    const original = "2024-01-31T23:59:59.999999999Z";
    expect(
      await executeTool(
        dateAddSubtract,
        { input: original },
        { months: 1, seconds: 0.001 }
      )
    ).toMatchObject({
      success: true,
      data: { original, result: "2024-03-01T00:00:00.000999999Z" },
    });
  });
  it("rejects impossible slash dates before native rollover", async () => {
    expect(
      await executeTool(ageCalculator, {
        birthdate: "02/30/2026",
        referenceDate: "2027-01-01",
      })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(icalGenerator, { startDate: "02/30/2026" })
    ).toMatchObject({ success: false });
  });
});

describe("Exchange and local clock changes", () => {
  it("avoids borrowing a local time from either side of a clock change for a meeting", async () => {
    const local = new Intl.DateTimeFormat().resolvedOptions();
    const options = vi
      .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
      .mockReturnValue({ ...local, timeZone: "America/New_York" });
    try {
      for (const startDate of ["2026-03-08T02:30", "2026-11-01 01:30"]) {
        expect(await executeTool(icalGenerator, { startDate })).toMatchObject({
          success: false,
        });
        const parsed = await executeTool<{ output: string; valid: boolean }>(
          dateParser,
          { input: startDate }
        );
        if (!parsed.success) throw new Error(parsed.error.message);
        expect(parsed.data.valid).toBe(false);
        expect(parsed.data.output).toContain("America/New_York");
      }
      const event = await executeTool<{ output: string }>(icalGenerator, {
        startDate: "2026-11-01T01:30-05:00",
      });
      if (!event.success) throw new Error(event.error.message);
      expect(event.data.output).toContain(
        "DTSTART:20261101T063000Z\r\nDTEND:20261101T073000Z"
      );
      const day = await executeTool<{ output: string }>(icalGenerator, {
        startDate: "2026-03-08T02:30",
        allDay: true,
      });
      if (!day.success) throw new Error(day.error.message);
      expect(day.data.output).toContain("DTSTART;VALUE=DATE:20260308");
    } finally {
      options.mockRestore();
    }
  });
  it.each([
    "DTSTART;VALUE=DATE:20260410T102000Z",
    "DTSTART:20260410T010000Z\nDTSTART:20260410T090000Z",
    "DTSTART;VALUE=DATE-TIME:20260410",
    "DTSTART;TZID=Europe/London:20260410T102000Z",
    "DTSTART:20260410T102000Z\nDTEND:20260410",
    "DTSTART:20260410T102000Z\nDTEND:20260410T101900Z",
    "DTSTART;VALUE=DATE:20260410\nDTEND;VALUE=DATE:20260410",
  ])("reports inconsistent calendar fields in %s", async (fields) => {
    const input =
      "BEGIN:VCALENDAR\nBEGIN:VEVENT\n" +
      fields +
      "\nEND:VEVENT\nEND:VCALENDAR";
    expect(await executeTool(icalParser, { input })).toMatchObject({
      success: false,
    });
  });
  it("keeps repeated local hours distinct down to the fractional second", async () => {
    for (const [repeatedTime, hour] of [
      ["earlier", "05"],
      ["later", "06"],
    ]) {
      expect(
        await executeTool(
          timezoneConverter,
          { input: "2026-11-01T01:30:00.000000123" },
          { fromTimezone: "America/New_York", toTimezone: "UTC", repeatedTime }
        )
      ).toMatchObject({
        success: true,
        data: { iso: "2026-11-01T" + hour + ":30:00.000000123Z" },
      });
    }
  });
  it.each([
    [
      "30 2 * * *",
      "America/New_York",
      "2026-03-08T00:00Z",
      ["2026-03-09T06:30:00.000Z", "2026-03-10T06:30:00.000Z"],
    ],
    [
      "45 1 * * *",
      "Australia/Lord_Howe",
      "2026-04-04T14:00Z",
      ["2026-04-04T14:45:00.000Z", "2026-04-04T15:15:00.000Z"],
    ],
    [
      "0 0 * * *",
      "Pacific/Apia",
      "2011-12-29T10:00Z",
      ["2011-12-30T10:00:00.000Z", "2011-12-31T10:00:00.000Z"],
    ],
  ] as const)(
    "resolves scheduled %s across clock changes in %s",
    async (input, timeZone, startAfter, nextRuns) => {
      expect(
        await executeTool(
          cronNextRuns,
          { input },
          { timeZone, startAfter, count: 2 }
        )
      ).toMatchObject({ success: true, data: { nextRuns } });
    }
  );
});

describe("Explicit numeric date units", () => {
  it.each([
    ["0", "1899-12-31T00:00:00.000Z"],
    ["59.5", "1900-02-28T12:00:00.000Z"],
    ["61", "1900-03-01T00:00:00.000Z"],
    ["2958465.5", "9999-12-31T12:00:00.000Z"],
  ])("reads Excel serial %s with either unit setting", async (input, iso) => {
    for (const inputUnit of ["auto", "excel-serial"]) {
      expect(
        await executeTool(excelDateConverter, { input }, { inputUnit })
      ).toMatchObject({ success: true, data: { iso } });
    }
  });
  it.each(["-1", "60", "60.5", "2958466", "5373484"])(
    "rejects Excel serial %s without guessing a timestamp",
    async (input) => {
      for (const inputUnit of ["auto", "excel-serial"]) {
        expect(
          await executeTool(excelDateConverter, { input }, { inputUnit })
        ).toMatchObject({ success: false });
      }
    }
  );
  it.each(["0", "1721000", "2451545.00000000001", "5373485", "0x256841"])(
    "rejects out-of-range or non-whole Julian day %s",
    async (input) => {
      for (const inputUnit of ["auto", "julian-day"]) {
        expect(
          await executeTool(julianDayConverter, { input }, { inputUnit })
        ).toMatchObject({ success: false });
      }
    }
  );
  it.each([
    ["1721001", "-000001-11-03T00:00:00.000Z"],
    ["5373484", "9999-12-31T00:00:00.000Z"],
  ])("accepts supported Julian day boundary %s", async (input, iso) => {
    expect(
      await executeTool(
        julianDayConverter,
        { input },
        { inputUnit: "julian-day" }
      )
    ).toMatchObject({ success: true, data: { iso } });
  });
  it.each([excelDateConverter, julianDayConverter])(
    "distinguishes serials, timestamps and inserted calendar text in $meta.name",
    async (tool) => {
      const inputUnit =
        tool === excelDateConverter ? "excel-serial" : "julian-day";
      const input = "1735689600";
      const iso = "2025-01-01T00:00:00.000Z";
      expect(await executeTool(tool, { input }, { inputUnit })).toMatchObject({
        success: false,
      });
      expect(await executeTool(tool, { input })).toMatchObject({
        success: true,
        data: { iso },
      });
      expect(
        await executeTool(tool, { input: iso }, { inputUnit })
      ).toMatchObject({ success: true, data: { iso } });
      expect(
        await executeTool(tool, { input: "0" }, { inputUnit: "seconds" })
      ).toMatchObject({
        success: true,
        data: { iso: "1970-01-01T00:00:00.000Z" },
      });
      expect(
        await executeTool(
          tool,
          { input: "1000" },
          { inputUnit: "milliseconds" }
        )
      ).toMatchObject({
        success: true,
        data: { iso: "1970-01-01T00:00:01.000Z" },
      });
    }
  );
});
