import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { utcConverter } from "../../../src/tools/datetime/utc-converter";
import { unixTimestamp } from "../../../src/tools/datetime/unix-timestamp";
import { excelDateConverter } from "../../../src/tools/datetime/excel-date-converter";
import { epochConverter } from "../../../src/tools/datetime/epoch-converter";
import { durationCalculator } from "../../../src/tools/datetime/duration-calculator";
import { dateDifference } from "../../../src/tools/datetime/date-difference";
import { workdaysCalculator } from "../../../src/tools/datetime/workdays-calculator";
import { timeParser } from "../../../src/tools/datetime/time-parser";
import { time12h24hConverter } from "../../../src/tools/datetime/time-12h-24h-converter";

describe("time workspaces", () => {
  it.each([
    [0, "1899-12-31T00:00:00.000Z"],
    [1, "1900-01-01T00:00:00.000Z"],
    [59.5, "1900-02-28T12:00:00.000Z"],
    [61, "1900-03-01T00:00:00.000Z"],
  ])(
    "keeps Excel serial %s consistent in both tools",
    async (excelSerial, iso) => {
      expect(
        await executeTool(excelDateConverter, { input: String(excelSerial) })
      ).toMatchObject({ data: { excelSerial, iso } });
      expect(
        await executeTool(excelDateConverter, { input: iso })
      ).toMatchObject({ data: { excelSerial, iso } });
      expect(await executeTool(epochConverter, { input: iso })).toMatchObject({
        data: { excelSerial },
      });
    }
  );
  it.each(["60", "60.5", "1900-02-29"])(
    "reports the fictitious leap day for %s",
    async (input) => {
      expect(await executeTool(excelDateConverter, { input })).toMatchObject({
        success: false,
      });
    }
  );
  it("honors the selected zone and direction for local input and explicit offsets", async () => {
    const options = { timezone: "Asia/Kathmandu" };
    const input = { input: "2026-01-01T05:45" };
    expect(
      await executeTool(utcConverter, input, {
        ...options,
        direction: "to-utc",
      })
    ).toMatchObject({ data: { iso: "2026-01-01T00:00:00.000Z" } });
    expect(
      await executeTool(utcConverter, input, {
        ...options,
        direction: "from-utc",
      })
    ).toMatchObject({ data: { iso: "2026-01-01T05:45:00.000Z" } });
    expect(
      await executeTool(
        utcConverter,
        { input: input.input + "+05:30" },
        options
      )
    ).toMatchObject({ data: { iso: "2026-01-01T00:15:00.000Z" } });
  });
  it("requires a decision for a repeated wall clock and rejects skipped times", async () => {
    const input = { input: "2026-11-01T01:30" };
    const zone = { timezone: "America/New_York" };
    const repeated = await executeTool(utcConverter, input, zone);
    if (repeated.success)
      throw new Error("Repeated time was silently resolved");
    expect(repeated.error.message).toMatch(/twice/);
    for (const [repeatedTime, h] of [
      ["earlier", "05"],
      ["later", "06"],
    ]) {
      expect(
        await executeTool(utcConverter, input, { ...zone, repeatedTime })
      ).toMatchObject({ data: { iso: "2026-11-01T" + h + ":30:00.000Z" } });
    }
    const skipped = await executeTool(
      utcConverter,
      { input: "2026-03-08T02:40" },
      zone
    );
    if (skipped.success)
      throw new Error("Nonexistent time was silently resolved");
    expect(skipped.error.message).toMatch(/does not exist/);
  });
  it("keeps every copyable timestamp exact before the epoch", async () => {
    const expected = {
      data: {
        instant: {
          iso: "1969-12-31T23:59:59.999999999Z",
          seconds: "-0.000000001",
          milliseconds: "-0.000001",
          microseconds: "-0.001",
          nanoseconds: "-1",
        },
      },
    };
    expect(
      await executeTool(
        unixTimestamp,
        { input: "-1" },
        { inputUnit: "nanoseconds" }
      )
    ).toMatchObject(expected);
    expect(
      await executeTool(
        epochConverter,
        { input: "-1" },
        { inputUnit: "nanoseconds" }
      )
    ).toMatchObject(expected);
  });
  it("counts both UTC dates even when the times are less than a day apart", async () => {
    for (const [input1, input2] of [
      ["2026-01-02T23:59Z", "2026-01-03T01:00Z"],
      ["2026-01-03", "2026-01-02"],
    ]) {
      expect(
        await executeTool(workdaysCalculator, { input1, input2 })
      ).toMatchObject({ data: { totalDays: 2, businessDays: 1, weekends: 1 } });
    }
  });
  it("rejects impossible dates before the calendar rolls to the next month", async () => {
    const pair = { input1: "2025-02-29", input2: "2025-03-01" };
    expect(await executeTool(workdaysCalculator, pair)).toMatchObject({
      success: false,
    });
    expect(await executeTool(dateDifference, pair)).toMatchObject({
      success: false,
    });
    expect(
      await executeTool(utcConverter, { input: "2025-02-29T12:00Z" })
    ).toMatchObject({ success: false });
  });
  it.each(["00:50 AM", "13:00 AM", "00:13 PM"])(
    "rejects %s as a 12-hour time",
    async (input) => {
      expect(await executeTool(timeParser, { input })).toMatchObject({
        success: false,
      });
      expect(await executeTool(time12h24hConverter, { input })).toMatchObject({
        success: false,
      });
    }
  );
  it.each([
    ["-01:30:00", "0.1", "-01:29:59.9", "-5399.9"],
    ["0.1", "0.2", "00:00:00.3", "0.3"],
    ["36:05:59.999999999", "0.000000001", "36:06:00", "129960"],
  ])(
    "keeps signs and exact fractions for %s and %s",
    async (input1, input2, resultFormatted, exactSeconds) => {
      expect(
        await executeTool(durationCalculator, { input1, input2 })
      ).toMatchObject({ data: { resultFormatted, exactSeconds } });
    }
  );
  it.each([
    "18:12:60",
    "03:2x:00",
    "00:60:00",
    "Infinity",
    "00:10:00x",
    "1.0000000009",
  ])("rejects invalid duration %s", async (input1) => {
    expect(
      await executeTool(durationCalculator, { input1, input2: "0" })
    ).toMatchObject({ success: false });
  });
});
