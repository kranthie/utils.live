import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { cronBuilder } from "../../../src/tools/datetime/cron-builder";
import { cronValidator } from "../../../src/tools/datetime/cron-validator";
import { cronParser } from "../../../src/tools/datetime/cron-parser";
import { cronToEnglish } from "../../../src/tools/datetime/cron-to-english";
import { englishToCron } from "../../../src/tools/datetime/english-to-cron";
import { durationFormatter } from "../../../src/tools/datetime/duration-formatter";
import { intervalCalculator } from "../../../src/tools/datetime/interval-calculator";
import { rateLimiterCalculator } from "../../../src/tools/datetime/rate-limiter-calculator";
import { excelDateConverter } from "../../../src/tools/datetime/excel-date-converter";
import { meetingPlanner } from "../../../src/tools/datetime/meeting-planner";
import { timezoneList } from "../../../src/tools/datetime/timezone-list";

describe("cron field integrity", () => {
  it.each([
    "3x * * * *",
    "*/5/2 * * * *",
    "1-61/5 * * * *",
    "* 20-2/3 * * *",
    "? * * * *",
    "0 9 * * 1,",
    "0 9 * * * 2026oops",
    "0 9 * * * 2026 1",
  ])("does not silently discard fields in %s", async (input) => {
    expect(await executeTool(cronValidator, { input })).toMatchObject({
      data: { valid: false },
    });
    expect(await executeTool(cronParser, { input })).toMatchObject({
      success: false,
    });
    expect(await executeTool(cronToEnglish, { input })).toMatchObject({
      success: false,
    });
  });
  it("checks custom fields before generating the expression", async () => {
    expect(
      await executeTool(cronBuilder, {
        preset: "custom",
        minute: "0 8",
        hour: "",
      })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(cronBuilder, { preset: "custom", minute: "65" })
    ).toMatchObject({ success: false });
  });
  it("warns that the last-day preset requires a calendar check", async () => {
    const result = await executeTool<{ output: string }>(cronBuilder, {
      preset: "last-day-of-month",
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain("only if tomorrow is the first day");
  });
  it("keeps a trailing year in the parser and validator", async () => {
    const input = "0 9 ? 1 7 2028";
    expect(await executeTool(cronValidator, { input })).toMatchObject({
      data: { valid: true },
    });
    const result = await executeTool<{ output: string }>(cronParser, { input });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain(
      "Sunday, at month January, at year 2028"
    );
    expect(await executeTool(cronToEnglish, { input })).toMatchObject({
      success: false,
    });
  });
  it("explains bounded steps and both day tests without making a fictional clock time", async () => {
    const result = await executeTool<{ output: string }>(cronToEnglish, {
      input: "0-30/15 9-17 1 * 1,7",
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain(
      "Every 15 minutes starting at 0 through 30"
    );
    expect(result.data.output).toContain("hour 9 through 17");
    expect(result.data.output).toContain(
      "day-of-month 1 or at day-of-week Monday or at day-of-week Sunday"
    );
    expect(result.data.output).not.toContain("9-17:0-30");
  });
  it.each([
    ["every weekday at 9:35 pm", "35 21 * * 1-5"],
    ["every saturday at 12:45 am", "45 0 * * 6"],
    ["every day at 12:30 pm", "30 12 * * *"],
    ["every 60 minutes", "0 * * * *"],
    ["every 24 hours", "0 0 * * *"],
  ])("translates %s into a valid schedule", async (input, output) => {
    expect(await executeTool(englishToCron, { input })).toMatchObject({
      data: { output, confidence: "high" },
    });
    expect(await executeTool(cronValidator, { input: output })).toMatchObject({
      data: { valid: true },
    });
  });
  it.each([
    "every day at 00:30 pm",
    "every monday at 25:00",
    "every day at 13:60",
    "every 0 minutes",
    "every 7 minutes",
    "every 5 hours",
  ])("declines impossible or nonuniform intervals for %s", async (input) => {
    expect(await executeTool(englishToCron, { input })).toMatchObject({
      data: { confidence: "none" },
    });
  });
});

describe("local availability and timing precision", () => {
  it("finds fractional-hour overlap missed by whole UTC hours", async () => {
    const result = await executeTool<{
      output: string;
      overlappingHours: string[];
    }>(meetingPlanner, {
      timezones: "Asia/Kolkata,Asia/Kathmandu",
      businessStart: 9,
      businessEnd: 10,
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.overlappingHours).toEqual(["03:30 UTC"]);
    expect(result.data.output).toContain("03:30 - 04:15 UTC");
    expect(result.data.output).toContain("09:15 - 10:00");
    expect(result.data.output).toContain("09:00 - 09:45");
  });
  it("handles overnight hours and rejects unspecified lengths", async () => {
    const timezones = "UTC,Asia/Kolkata";
    expect(
      await executeTool(meetingPlanner, {
        timezones,
        businessStart: 20,
        businessEnd: 2,
      })
    ).toMatchObject({ data: { overlappingHours: ["20:00 UTC"] } });
    expect(
      await executeTool(meetingPlanner, {
        timezones,
        businessStart: 9,
        businessEnd: 9,
      })
    ).toMatchObject({ success: false });
  });
  it("finds names with spaces and the browser's additional zones", async () => {
    expect(
      await executeTool(timezoneList, { filter: " new york " })
    ).toMatchObject({ data: { timezones: ["America/New_York"] } });
    if (Intl.supportedValuesOf?.("timeZone").includes("Pacific/Chatham")) {
      expect(
        await executeTool(timezoneList, { filter: "Chatham" })
      ).toMatchObject({ data: { timezones: ["Pacific/Chatham"] } });
    }
  });
  it.each(["1.5", "9007199254740993", "Infinity", "0x80"])(
    "rejects ambiguous whole milliseconds %s",
    async (input) => {
      expect(await executeTool(durationFormatter, { input })).toMatchObject({
        success: false,
      });
    }
  );
  it("shows fractions of a workbook day and preserves a millisecond across conversions", async () => {
    const iso = "2025-01-01T12:00:00.001Z";
    const result = await executeTool<{ output: string; excelSerial: number }>(
      excelDateConverter,
      { input: iso }
    );
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toBe(
      iso + " = Excel serial " + result.data.excelSerial
    );
    expect(
      await executeTool(excelDateConverter, {
        input: String(result.data.excelSerial),
      })
    ).toMatchObject({ data: { iso } });
    expect(
      await executeTool(excelDateConverter, { input: "45658.5" })
    ).toMatchObject({
      data: { output: "Excel serial 45658.5 = 2025-01-01T12:00:00.000Z" },
    });
  });
  it("counts completed polling intervals at a decimal boundary", async () => {
    const result = await executeTool<{ output: string }>(intervalCalculator, {
      duration: 1.001,
      intervalMs: 1,
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain("Executions: 1001");
  });
  it("does not round slow or fast rates to zero", async () => {
    const slow = await executeTool<{ output: string }>(rateLimiterCalculator, {
      requests: 1,
      windowSeconds: 86400,
    });
    const fast = await executeTool<{ output: string }>(rateLimiterCalculator, {
      requests: 1000000,
      windowSeconds: 1,
    });
    const poll = await executeTool<{ output: string }>(intervalCalculator, {
      intervalMs: 86400000,
    });
    if (!slow.success || !fast.success || !poll.success)
      throw new Error("Valid rates failed");
    expect(slow.data.output).toContain("0.00001157 requests/second");
    expect(fast.data.output).toContain("0.001000ms per token");
    expect(poll.data.output).toContain("0.00001157 Hz");
  });
});
