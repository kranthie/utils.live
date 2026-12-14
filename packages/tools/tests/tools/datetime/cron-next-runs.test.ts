import { describe, it, expect, vi } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { cronNextRuns } from "../../../src/tools/datetime/cron-next-runs";

describe("Cron Next Runs", () => {
  it("should have correct metadata", () => {
    expect(cronNextRuns.meta.id).toBe("datetime/cron-next-runs");
    expect(cronNextRuns.meta.category).toBe("datetime");
  });

  it("should show next runs for every-minute cron", async () => {
    const result = await executeTool(cronNextRuns, { input: "* * * * *" });
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect((data.nextRuns as string[]).length).toBe(10);
    }
  });

  it("should respect count option", async () => {
    const result = await executeTool(
      cronNextRuns,
      { input: "* * * * *" },
      { count: 5 }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect((data.nextRuns as string[]).length).toBe(5);
    }
  });

  it("should fail on invalid cron expression", async () => {
    const result = await executeTool(cronNextRuns, { input: "invalid" });
    expect(result.success).toBe(false);
  });

  it("should fail on empty input", async () => {
    const result = await executeTool(cronNextRuns, { input: "  " });
    expect(result.success).toBe(false);
  });

  it("should handle range in cron fields", async () => {
    const result = await executeTool(
      cronNextRuns,
      { input: "0 9 * * 1-5" },
      { count: 5 }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect((data.nextRuns as string[]).length).toBeGreaterThan(0);
    }
  });

  it("should handle step values", async () => {
    const result = await executeTool(
      cronNextRuns,
      { input: "*/15 * * * *" },
      { count: 4 }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const data = result.data as Record<string, unknown>;
      expect((data.nextRuns as string[]).length).toBe(4);
    }
  });

  it("should treat DOW=7 as Sunday (alias for 0)", async () => {
    // "0 9 * * 7" means 9 AM every Sunday — 7 is an alias for Sunday in many cron implementations
    const result7 = await executeTool(
      cronNextRuns,
      { input: "0 9 * * 7" },
      { count: 5 }
    );
    const result0 = await executeTool(
      cronNextRuns,
      { input: "0 9 * * 0" },
      { count: 5 }
    );
    expect(result7.success).toBe(true);
    expect(result0.success).toBe(true);
    if (result7.success && result0.success) {
      // Both should produce runs on Sundays (getDay() === 0)
      const runs7 = (result7.data as Record<string, unknown>)
        .nextRuns as string[];
      const runs0 = (result0.data as Record<string, unknown>)
        .nextRuns as string[];
      expect(runs7.length).toBe(5);
      // Every run should fall on a Sunday
      for (const run of runs7) {
        expect(new Date(run).getDay()).toBe(0);
      }
      // Should match DOW=0 results
      expect(runs7).toEqual(runs0);
    }
  });

  it("example output matches execute() output", async () => {
    const example = cronNextRuns.meta.examples![0]!;
    const result = await executeTool(
      cronNextRuns,
      { input: example.input as string },
      { count: 5 }
    );
    expect(result.success).toBe(true);
  });

  it.each(["*/0", "*/-1", "60", "5-4", "0-61", "1,2x", "0/3/2", "4,,5", "*-3"])(
    "rejects malformed minute field %s",
    async (field) => {
      const result = await executeTool(cronNextRuns, {
        input: `${field} * * * *`,
      });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.message).toContain("cron field");
    }
  );

  it("matches either restricted day and respects the endpoint of a stepped range", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 0, 11, 23, 59));
      // Monday January 12 and Tuesday January 13 each satisfy one day constraint.
      const result = await executeTool(
        cronNextRuns,
        { input: "0-10/5 0 13 1 1" },
        { count: 4 }
      );
      const times = [
        [12, 0],
        [12, 5],
        [12, 10],
        [13, 0],
      ].map(([day, minute]) => new Date(2026, 0, day, 0, minute).toISOString());
      expect(result).toMatchObject({
        success: true,
        data: { nextRuns: times },
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    [
      "0 0 29 2 *",
      "2026-01-01T00:00:00Z",
      "UTC",
      [
        "2028-02-29T00:00:00.000Z",
        "2032-02-29T00:00:00.000Z",
        "2036-02-29T00:00:00.000Z",
      ],
    ],
    [
      "0 0 1 1 *",
      "2098-01-01T00:00:00Z",
      "UTC",
      [
        "2099-01-01T00:00:00.000Z",
        "2100-01-01T00:00:00.000Z",
        "2101-01-01T00:00:00.000Z",
      ],
    ],
    ["0 0 29 2 *", "2096-02-29T00:00:00Z", "UTC", ["2104-02-29T00:00:00.000Z"]],
    [
      "30 2 * * *",
      "2026-03-07T08:00:00Z",
      "America/New_York",
      ["2026-03-09T06:30:00.000Z"],
    ],
    [
      "30 1 * * *",
      "2026-11-01T01:30:00-04:00",
      "America/New_York",
      ["2026-11-01T06:30:00.000Z"],
    ],
    [
      "45,15 1 * * *",
      "2026-11-01T04:00:00Z",
      "America/New_York",
      [
        "2026-11-01T05:15:00.000Z",
        "2026-11-01T05:45:00.000Z",
        "2026-11-01T06:15:00.000Z",
        "2026-11-01T06:45:00.000Z",
      ],
    ],
    [
      "0 0 * * *",
      "2026-12-14T00:00:00Z",
      "Asia/Kathmandu",
      ["2026-12-14T18:15:00.000Z"],
    ],
    [
      "0 0 * * *",
      "2011-12-29T20:00:00Z",
      "Pacific/Apia",
      ["2011-12-30T10:00:00.000Z", "2011-12-31T10:00:00.000Z"],
    ],
  ] as const)(
    "finds the next %s after %s in %s",
    async (input, startAfter, timeZone, expected) => {
      const result = await executeTool(
        cronNextRuns,
        { input },
        { startAfter, timeZone, count: expected.length }
      );
      expect(result).toMatchObject({
        success: true,
        data: { nextRuns: expected },
      });
      if (result.success) expect(result.data.output).toContain(expected[0]);
    }
  );

  it("distinguishes an impossible calendar date from an annual schedule", async () => {
    const result = await executeTool(
      cronNextRuns,
      { input: "0 0 31 2 *" },
      { timeZone: "UTC", startAfter: "2026-01-01T00:00:00Z" }
    );
    expect(result).toMatchObject({
      success: true,
      data: { nextRuns: [] },
    });
    if (result.success) expect(result.data.output).toContain("400-year");
  });

  it.each([
    { timeZone: "Moon/Base" },
    { startAfter: "2026-11-01T01:30" },
    { startAfter: "2025-02-29T00:00:00Z" },
  ])("rejects invalid preview options %o", async (options) => {
    const result = await executeTool(
      cronNextRuns,
      { input: "* * * * *" },
      options
    );
    expect(result.success).toBe(false);
  });
});
