import { describe, expect, it } from "vitest";
import { getTool } from "@/lib/tools/get-tool";
import {
  extractedValues,
  extractionTools,
  selectValues,
  unfiltered,
} from "@/lib/tools/extracted-values";

describe("extracted value lists", () => {
  it.each(extractionTools)(
    "derives a useful list from the published %s result",
    (id) => {
      const [category, slug] = id.split("/");
      const example = getTool(category!, slug!)!.examples[0]!;
      const result = JSON.parse(example.output) as Record<string, unknown>;
      const rows = extractedValues(id, result)!;
      expect(rows.length).toBeGreaterThan(0);
      expect(rows).toHaveLength(result.count as number);
      expect(rows.every(({ value }) => value && !/[\r\n]/.test(value))).toBe(
        true
      );
      expect(selectValues(rows, unfiltered)).toBe(rows);
    }
  );
  it("filters a label before keeping the first matching destination, comparing exact paths", () => {
    const rows = extractedValues("markdown/link-extractor", {
      links: [
        { text: "Start", url: "/A" },
        { text: "Overview", url: "/A" },
        { text: "Full view", url: "/a" },
        { text: "no target", url: "" },
      ],
    })!;
    expect(rows).toHaveLength(3);
    expect(selectValues(rows, { query: " VIEW ", unique: true })).toEqual(
      rows.slice(1)
    );
    expect(selectValues(rows, { query: "", unique: true })).toEqual([
      rows[0],
      rows[2],
    ]);
    expect(selectValues(rows, { query: "no target", unique: false })).toEqual(
      []
    );
    expect(rows[0]?.label).toBe("Start");
  });
  it("retains converted zero and negative values", () => {
    expect(
      extractedValues("text/number-extractor", { numbers: [0, -1.5] })
    ).toEqual([{ value: "0" }, { value: "-1.5" }]);
    expect(
      extractedValues("text/date-extractor", { dates: [] })
    ).toBeUndefined();
  });
});
