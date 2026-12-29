import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { dateExtractor } from "../../../src/tools/text/date-extractor";
import { holidayLookup } from "../../../src/tools/datetime/holiday-lookup";

interface Match {
  original: string;
  parsed?: string;
  format: string;
  candidates?: string[];
}
async function extract(
  input: string,
  dateOrder?: "month-first" | "day-first" | "flag"
): Promise<Match[]> {
  const result = await executeTool<{ dates: Match[] }>(
    dateExtractor,
    { input },
    { dateOrder }
  );
  if (!result.success) throw new Error(result.error.message);
  return result.data.dates;
}
describe("calendar dates", () => {
  it("keeps first appearance order across formats and does not guess impossible dates", async () => {
    const dates = await extract(
      "3rd Sept. 2026, 2000-02-29T18:00Z, 2026-02-29, 25/12/2026, February 30, 2025, 25/12/2026, 2000-02-29, 10.04.0005, March 1st, 2024"
    );
    expect(dates.map((d) => d.parsed)).toEqual([
      "2026-09-03",
      "2000-02-29",
      undefined,
      "2026-12-25",
      undefined,
      "0005-04-10",
      "2024-03-01",
    ]);
    expect(dates[3]?.format).toBe("DD/MM/YYYY");
  });
  it("preserves the only possible dates under every preference", async () => {
    for (const order of ["month-first", "day-first", "flag"] as const) {
      const dates = await extract(
        "3/16/2026, 16/3/2026, 02.03.2026, 1/1/2024, 00/00/0000",
        order
      );
      expect(dates.map((d) => d.parsed)).toEqual([
        "2026-03-16",
        "2026-03-16",
        "2026-03-02",
        "2024-01-01",
        undefined,
      ]);
      expect(dates.some((d) => d.candidates)).toBe(false);
    }
  });
  it("reports both interpretations and lets users defer choosing", async () => {
    const input = "07/09/2026";
    const [us, eu] = ["2026-07-09", "2026-09-07"];
    expect((await extract(input))[0]).toMatchObject({
      parsed: us,
      candidates: [us, eu],
    });
    expect((await extract(input, "day-first"))[0]).toMatchObject({
      parsed: eu,
      candidates: [us, eu],
    });
    expect((await extract(input, "flag"))[0]).toMatchObject({
      parsed: undefined,
      candidates: [us, eu],
    });
  });
  it("keeps calendar dates separate from time zone offsets", async () => {
    for (const country of ["us", "international"]) {
      const result = await executeTool<{ output: string }>(holidayLookup, {
        year: 2025,
        country,
      });
      if (!result.success) throw new Error(result.error.message);
      expect(result.data.output).toContain("2025-01-01 (Wed)  New Year's Day");
      expect(result.data.output).toContain("2025-12-25 (Thu)  Christmas Day");
      if (country === "us")
        expect(result.data.output).toContain(
          "2025-01-20 (Mon)  Martin Luther King Jr. Day"
        );
    }
  });
});
