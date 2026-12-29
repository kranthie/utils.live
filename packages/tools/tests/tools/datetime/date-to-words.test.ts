import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { dateToWords } from "../../../src/tools/datetime/date-to-words";

describe("Date to Words", () => {
  it("should have correct metadata", () => {
    expect(dateToWords.meta.id).toBe("datetime/date-to-words");
    expect(dateToWords.meta.category).toBe("datetime");
  });

  it("should convert a date to words", async () => {
    const result = await executeTool(dateToWords, {
      input: "2024-01-15T12:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("January");
      expect(data.output as string).toContain("fifteenth");
    }
  });

  it("should handle ordinals correctly for various days", async () => {
    const result = await executeTool(dateToWords, {
      input: "2024-03-02T12:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("second");
      expect(data.output as string).toContain("March");
    }
  });

  it("should handle third day ordinal", async () => {
    const result = await executeTool(dateToWords, {
      input: "2024-05-03T12:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("third");
    }
  });

  it("should handle fifth day ordinal", async () => {
    const result = await executeTool(dateToWords, {
      input: "2024-01-05T12:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("fifth");
    }
  });

  it("should handle eighth day ordinal", async () => {
    const result = await executeTool(dateToWords, {
      input: "2024-01-08T12:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("eighth");
    }
  });

  it("should handle ninth day ordinal", async () => {
    const result = await executeTool(dateToWords, {
      input: "2024-01-09T12:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("ninth");
    }
  });

  it("should handle twelfth day ordinal", async () => {
    const result = await executeTool(dateToWords, {
      input: "2024-01-12T12:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("twelfth");
    }
  });

  it("should handle twentieth day ordinal", async () => {
    const result = await executeTool(dateToWords, {
      input: "2024-01-20T12:00:00Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("twentieth");
    }
  });

  it("should fail on empty input", async () => {
    const result = await executeTool(dateToWords, { input: "" });
    expect(result.success).toBe(false);
  });

  it("should fail on invalid input", async () => {
    const result = await executeTool(dateToWords, { input: "invalid" });
    expect(result.success).toBe(false);
  });

  it("should handle unix timestamp", async () => {
    const result = await executeTool(dateToWords, { input: "1704067200" });
    expect(result.success).toBe(true);
  });

  it("date-to-words should be timezone-invariant: 2025-07-04 must be Friday the fourth", async () => {
    // Regression: getDay()/getDate()/getMonth()/getFullYear() used local time.
    // "2025-07-04" is UTC midnight; in PDT (UTC-7) it is Jul 3 (Thursday)
    // giving the wrong output "Thursday, the third of July".
    // July 4, 2025 UTC is a Friday.
    const result = await executeTool(dateToWords, { input: "2025-07-04" });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect(data.output as string).toContain("Friday");
      expect(data.output as string).toContain("fourth");
      expect(data.output as string).toContain("July");
    }
  });
});

describe("Date to Words calendar and epoch inputs", () => {
  it.each([
    "2025-02-29",
    "2024-02-31",
    "2024-02-31T03:00Z",
    "2024/02/31",
    "2/29/2025",
    "February 29, 2025",
    "31 Apr 2025",
    "Feb. 29, 2025",
    "29 Feb. 2025",
    "February 29 2025 10:30",
    "Feb 29, 2025 19:30:00 GMT",
    "2025-02",
    "2024-10-16 13:45 PM",
    "2024-04-01 09:00 unknown",
  ])("rejects %s instead of rolling into the next month", async (input) => {
    const result = await executeTool(dateToWords, { input });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error?.message).toContain("Invalid calendar date");
  });
  it.each([
    ["2024-02-29", "2024-02-29"],
    ["29 Feb 2024", "2024-02-29"],
    ["Feb. 29, 2024", "2024-02-29"],
    ["29 Sept 2025", "2025-09-29"],
    ["1 Jan 2025 00:00", "2025-01-01"],
    ["July 4, 2025 12:17 am", "2025-07-04"],
    ["7/4/2025 11:55 PM -0200", "2025-07-05"],
    ["Sun, 06 Nov 1994 08:49:37 GMT", "1994-11-06"],
    ["-000001-01-01", "-000001-01-01"],
    ["2025-07-04T00:20", "2025-07-04"],
    ["2025-07-04T00:20:00.123456789+02:00", "2025-07-03"],
    ["2025-07-04T23:59:59-04:00", "2025-07-05"],
    ["4102444800", "2100-01-01"],
    ["-31536000000", "1969-01-01"],
    ["-0.000000001", "1969-12-31"],
    ["0000-01-01", "0000-01-01"],
  ] as const)("interprets %s as %s UTC", async (input, expected) => {
    const result = await executeTool(dateToWords, { input });
    expect(result.success).toBe(true);
    if (result.success) {
      const { output, utcDate, formal, monthFirst, dayFirst } =
        result.data as Record<string, string>;
      expect(utcDate).toBe(expected);
      expect(output).toBe([formal, monthFirst, dayFirst].join("\n"));
      expect(output).not.toContain("undefined");
      if (expected === "0000-01-01") expect(formal).toContain("one BC");
    }
  });
  it.each([
    ["seconds", "86400"],
    ["milliseconds", "86400000"],
    ["microseconds", "86400000000"],
    ["nanoseconds", "86400000000000"],
  ] as const)(
    "uses the chosen %s unit while still accepting a picked day",
    async (inputUnit, input) => {
      const options = { inputUnit };
      const numeric = await executeTool(dateToWords, { input }, options);
      expect(numeric).toMatchObject({
        success: true,
        data: {
          utcDate: "1970-01-02",
          interpretation: expect.stringContaining("(selected)") as string,
        },
      });
      const picked = await executeTool(
        dateToWords,
        { input: "2025-07-04" },
        options
      );
      expect(picked).toMatchObject({
        success: true,
        data: {
          utcDate: "2025-07-04",
          formal: "Friday, the fourth of July, two thousand twenty-five",
          monthFirst: "July fourth, two thousand twenty-five",
          dayFirst: "the fourth of July, two thousand and twenty-five",
        },
      });
    }
  );
});
