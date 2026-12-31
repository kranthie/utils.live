import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { ageCalculator } from "../../../src/tools/datetime/age-calculator";
import { calendarGenerator } from "../../../src/tools/datetime/calendar-generator";
import { countdownCalculator } from "../../../src/tools/datetime/countdown-calculator";
import { dateAddSubtract } from "../../../src/tools/datetime/date-add-subtract";
import { dateDifference } from "../../../src/tools/datetime/date-difference";
import { dateFormatter } from "../../../src/tools/datetime/date-formatter";
import { dateParser } from "../../../src/tools/datetime/date-parser";
import { dateRangeGenerator } from "../../../src/tools/datetime/date-range-generator";
import { dayOfYear } from "../../../src/tools/datetime/day-of-year";
import { daysInMonth } from "../../../src/tools/datetime/days-in-month";
import { iso8601Converter } from "../../../src/tools/datetime/iso8601-converter";
import { julianDayConverter } from "../../../src/tools/datetime/julian-day-converter";
import { leapYearChecker } from "../../../src/tools/datetime/leap-year-checker";
import { quarterCalculator } from "../../../src/tools/datetime/quarter-calculator";
import { relativeTime } from "../../../src/tools/datetime/relative-time";
import { rfc2822Converter } from "../../../src/tools/datetime/rfc2822-converter";
import { time12h24hConverter } from "../../../src/tools/datetime/time-12h-24h-converter";
import { timeParser } from "../../../src/tools/datetime/time-parser";
import { timezoneConverter } from "../../../src/tools/datetime/timezone-converter";
import { utcConverter } from "../../../src/tools/datetime/utc-converter";
import { weekNumber } from "../../../src/tools/datetime/week-number";

describe("calendar arithmetic", () => {
  it.each([
    ["2024-01-31T12:34:56.789Z", { months: 1 }, "2024-02-29T12:34:56.789Z"],
    [
      "2023-03-31",
      { months: 1, operation: "subtract" },
      "2023-02-28T00:00:00.000Z",
    ],
    ["2024-02-29", { years: 1 }, "2025-02-28T00:00:00.000Z"],
    ["2024-02-29", { years: 1, months: 1 }, "2025-03-29T00:00:00.000Z"],
    ["2024-03-09T16:00Z", { days: 1 }, "2024-03-10T16:00:00.000Z"],
    [
      "2024-11-03T05:30Z",
      { hours: 1.5, seconds: 1.001 },
      "2024-11-03T07:00:01.001Z",
    ],
  ] as const)("adjusts %s with %j in UTC", async (input, options, result) => {
    expect(
      await executeTool(dateAddSubtract, { input }, options)
    ).toMatchObject({ data: { result } });
  });
  it.each([
    { years: 1.25 },
    { months: 0.25 },
    { seconds: 0.0001 },
    { days: 1e20 },
  ])("rejects unrepresentable increments %j", async (options) => {
    expect(
      await executeTool(dateAddSubtract, { input: "2026-01-01" }, options)
    ).toMatchObject({ success: false });
  });
  it("keeps monthly recurrences anchored to the original day", async () => {
    expect(
      await executeTool(dateRangeGenerator, {
        startDate: "2024-01-31",
        endDate: "2024-04-30",
        step: "month",
      })
    ).toMatchObject({
      data: {
        count: 4,
        output: "2024-01-31\n2024-02-29\n2024-03-31\n2024-04-30",
      },
    });
  });
  it("rejects partial ranges instead of silently dropping dates", async () => {
    const startDate = "2024-01-01";
    expect(
      await executeTool(dateRangeGenerator, {
        startDate,
        endDate: "2026-09-26",
      })
    ).toMatchObject({ data: { count: 1000 } });
    expect(
      await executeTool(dateRangeGenerator, {
        startDate,
        endDate: "2026-09-27",
      })
    ).toMatchObject({ success: false });
  });
  it.each([
    ["2023-01-31", "2023-03-01", 0, 1, 1, "2024-01-31"],
    ["2020-02-29", "2023-02-28", 3, 0, 0, "2024-02-29"],
    ["2020-02-29", "2024-02-28", 3, 11, 30, "2024-02-29"],
    ["2020-02-29", "2024-02-29", 4, 0, 0, "2025-02-28"],
  ] as const)(
    "keeps nonnegative remaining days from %s to %s",
    async (birthdate, referenceDate, years, months, days, next) => {
      const age = await executeTool<{ output: string }>(ageCalculator, {
        birthdate,
        referenceDate,
      });
      if (!age.success) throw new Error(age.error.message);
      expect(age.data).toMatchObject({ years, months, days });
      expect(age.data.output).toContain("(" + next + ")");
    }
  );
});

describe("calendar input and display", () => {
  it.each([
    countdownCalculator,
    dateAddSubtract,
    dateFormatter,
    dayOfYear,
    daysInMonth,
    iso8601Converter,
    julianDayConverter,
    leapYearChecker,
    quarterCalculator,
    relativeTime,
    rfc2822Converter,
    weekNumber,
  ])("rejects nonexistent days in $meta.id", async (tool) => {
    expect(await executeTool(tool, { input: "2023-02-29" })).toMatchObject({
      success: false,
    });
  });
  it("keeps parse failures visible and rejects empty or impossible date pairs", async () => {
    expect(
      await executeTool(dateParser, { input: "2024-04-31" })
    ).toMatchObject({ data: { valid: false } });
    expect(
      await executeTool(ageCalculator, { birthdate: "2024-02-30" })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(dateRangeGenerator, {
        startDate: "2024-02-01",
        endDate: "2024-02-30",
      })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(dateDifference, { input1: " ", input2: "2024-01-01" })
    ).toMatchObject({ success: false });
  });
  it.each([
    ["-315619200000", "1960-01-01T00:00:00.000Z"],
    ["4102444800", "2100-01-01T00:00:00.000Z"],
    ["1735689600000000", "2025-01-01T00:00:00.000Z"],
  ])(
    "shares the epoch converter's unit detection for %s",
    async (input, iso) => {
      expect(await executeTool(dateParser, { input })).toMatchObject({
        data: { iso },
      });
      expect(await executeTool(utcConverter, { input })).toMatchObject({
        data: { iso },
      });
      expect(await executeTool(timezoneConverter, { input })).toMatchObject({
        data: { iso },
      });
      expect(await executeTool(iso8601Converter, { input })).toMatchObject({
        data: { full: iso },
      });
      expect(
        await executeTool(dateDifference, { input1: input, input2: iso })
      ).toMatchObject({ data: { seconds: 0 } });
    }
  );
  it("pairs UTC tokens with UTC offsets and protects bracketed literals", async () => {
    expect(
      await executeTool(
        dateFormatter,
        { input: "2025-01-02T03:45:06+05:30" },
        { format: "YYYY-MM-DD [at] HH:mm:ss Z ZZ [X]" }
      )
    ).toMatchObject({
      data: { output: "2025-01-01 at 22:15:06 +00:00 +0000 X" },
    });
  });
  it("retains the calendar year independently of the ISO week year", async () => {
    expect(
      await executeTool(iso8601Converter, { input: "2021-01-01" })
    ).toMatchObject({ data: { week: "2020-W53", ordinal: "2021-001" } });
    expect(
      await executeTool(weekNumber, { input: "2024-12-30" })
    ).toMatchObject({ data: { weekYear: 2025, weekNumber: 1, dayOfWeek: 1 } });
  });
  it("keeps early years out of the 1900s", async () => {
    const input = "0004-02-29";
    expect(await executeTool(iso8601Converter, { input })).toMatchObject({
      data: { week: "0004-W09", ordinal: "0004-060" },
    });
    expect(await executeTool(dayOfYear, { input })).toMatchObject({
      data: { dayOfYear: 60 },
    });
    expect(
      await executeTool(dateFormatter, { input }, { format: "YYYY YY" })
    ).toMatchObject({ data: { output: "0004 04" } });
    expect(await executeTool(quarterCalculator, { input })).toMatchObject({
      data: { quarterStart: "0004-01-01", quarterEnd: "0004-03-31" },
    });
    expect(await executeTool(daysInMonth, { input: "0000-02" })).toMatchObject({
      data: { days: 29 },
    });
    const jd = await executeTool<{ julianDay: number }>(julianDayConverter, {
      input,
    });
    if (!jd.success) throw new Error(jd.error.message);
    expect(
      await executeTool(julianDayConverter, {
        input: String(jd.data.julianDay),
      })
    ).toMatchObject({ data: { iso: input + "T00:00:00.000Z" } });
    const calendar = await executeTool<{ output: string }>(calendarGenerator, {
      month: 1,
      year: 1,
    });
    if (!calendar.success) throw new Error(calendar.error.message);
    expect(calendar.data.output.split("\n")[2]).toBe("    1  2  3  4  5  6");
  });
  it("does not reinterpret out-of-range or fractional fields", async () => {
    expect(await executeTool(calendarGenerator, { month: 2.5 })).toMatchObject({
      success: false,
    });
    expect(await executeTool(daysInMonth, { input: "0" })).toMatchObject({
      success: false,
    });
    expect(
      await executeTool(leapYearChecker, { input: "2024.5" })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(julianDayConverter, { input: "2451545.25" })
    ).toMatchObject({ success: false });
  });
  it("preserves explicit zero seconds and dotted meridiems", async () => {
    const input = "12:03:00 A.M.";
    expect(await executeTool(timeParser, { input })).toMatchObject({
      data: { formatted24: "00:03:00" },
    });
    expect(await executeTool(time12h24hConverter, { input })).toMatchObject({
      data: { time24: "00:03:00", time12: "12:03:00 AM" },
    });
  });
});
