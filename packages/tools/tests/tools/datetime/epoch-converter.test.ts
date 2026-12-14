import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { epochConverter } from "../../../src/tools/datetime/epoch-converter";

import { unixTimestamp } from "../../../src/tools/datetime/unix-timestamp";

describe("Epoch Converter", () => {
  it("should convert a date to multiple epoch formats", async () => {
    const result = await executeTool(epochConverter, {
      input: "2024-01-01T00:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect((result.data as Record<string, unknown>).output).toContain(
        "1704067200"
      );
    }
  });

  it("should handle Unix timestamp input", async () => {
    const result = await executeTool(epochConverter, { input: "1704067200" });
    expect(result.success).toBe(true);
  });

  it("should fail on invalid date", async () => {
    const result = await executeTool(epochConverter, { input: "invalid" });
    expect(result.success).toBe(false);
  });

  it("excel serial should be timezone-invariant (UTC-based)", async () => {
    // Regression: new Date(1899, 11, 30) uses local time, causing a fractional
    // day offset in non-UTC timezones (e.g. PDT offset = -7h / 24 ≈ -0.292 days).
    // 2025-01-01T00:00:00Z at midnight UTC must produce excelSerial 45658 (whole number).
    const result = await executeTool(epochConverter, {
      input: "2025-01-01T00:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.excelSerial).toBe(45658);
    }
  });
});

describe.each([epochConverter, unixTimestamp])(
  "$meta.name input units",
  (tool) => {
    it.each([
      ["4102444800", "auto", "2100-01-01T00:00:00.000Z"],
      ["+0001704067200123456", "auto", "2024-01-01T00:00:00.123456Z"],
      ["1704067200123456789", "auto", "2024-01-01T00:00:00.123456789Z"],
      ["1", "seconds", "1970-01-01T00:00:01.000Z"],
      ["1", "milliseconds", "1970-01-01T00:00:00.001Z"],
      ["1.5", "microseconds", "1970-01-01T00:00:00.0000015Z"],
      ["-.000000001", "seconds", "1969-12-31T23:59:59.999999999Z"],
      ["-1", "nanoseconds", "1969-12-31T23:59:59.999999999Z"],
      ["-1704067200123", "auto", "1916-01-01T23:59:59.877Z"],
      [
        "1969-12-31T20:29:59.999999999-03:30",
        "auto",
        "1969-12-31T23:59:59.999999999Z",
      ],
      ["Sat, 01 Jan 2000 01:00:00 GMT", "auto", "2000-01-01T01:00:00.000Z"],
      ["2000-02-29", "auto", "2000-02-29T00:00:00.000Z"],
      ["8640000000000000000000", "nanoseconds", "+275760-09-13T00:00:00.000Z"],
      ["-8640000000000000000000", "nanoseconds", "-271821-04-20T00:00:00.000Z"],
    ])("converts %s in %s", async (input, inputUnit, expected) => {
      const result = await executeTool(tool, { input }, { inputUnit });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.output).toContain(expected);
    });

    it.each([
      ["2024-02-30", "auto"],
      ["02/30/2024", "auto"],
      ["2023/02/29", "auto"],
      ["1900-02-29T00:00:00+05:30", "auto"],
      ["2024-01-01T24:00:00.000000001Z", "auto"],
      ["1e5", "auto"],
      ["0x10", "auto"],
      ["0b01", "auto"],
      [".1", "nanoseconds"],
      ["1.0000000001", "seconds"],
      ["8640000000000000000001", "nanoseconds"],
      ["-8640000000000000000001", "nanoseconds"],
      ["2024-01-01", "milliseconds"],
    ])("rejects %s in %s", async (input, inputUnit) => {
      const result = await executeTool(tool, { input }, { inputUnit });
      expect(result.success).toBe(false);
    });
  }
);

it("preserves the exact input in every unit and retains whole-number compatibility fields", async () => {
  const result = await executeTool(
    epochConverter,
    { input: "-1" },
    { inputUnit: "nanoseconds" }
  );
  expect(result.success).toBe(true);
  if (result.success) {
    expect(result.data).toMatchObject({
      seconds: -1,
      milliseconds: -1,
      microseconds: "-0.001",
      nanoseconds: "-1",
    });
    expect(result.data.output).toContain("Seconds:      -0.000000001");
    expect(result.data.output).toContain("Milliseconds: -0.000001");
  }
});

it.each([
  ["1900-01-01", 1],
  ["1900-02-28", 59],
  ["1900-03-01", 61],
])("maps %s to its Excel 1900-system serial", async (input, excelSerial) => {
  const result = await executeTool(epochConverter, { input });
  expect(result.success).toBe(true);
  if (result.success) expect(result.data.excelSerial).toBe(excelSerial);
});
