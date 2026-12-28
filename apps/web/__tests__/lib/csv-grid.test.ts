import { describe, expect, it } from "vitest";
import { displayRows } from "@/lib/tools/csv-grid";

describe("CSV display order", () => {
  const grid = {
    columns: ["Code", "Value"],
    rows: [
      ["item10", "1.9"],
      ["item5", "1.21"],
      ["item2", "9007199254740993100"],
      ["item1", "9007199254740993099"],
      ["item4", "-.45"],
      ["itemA", ""],
      ["item12", "-2.7"],
      ["item16", "0"],
      ["item17", "-0"],
      ["item15", "001.210"],
    ],
    total: 10,
  };
  it("compares signed decimals exactly and keeps equal representations in source order", () => {
    const before = JSON.stringify(grid);
    expect(displayRows(grid, "", { column: 1, descending: false })).toEqual([
      6, 4, 7, 8, 1, 9, 0, 3, 2, 5,
    ]);
    expect(displayRows(grid, "", { column: 1, descending: true })).toEqual([
      2, 3, 0, 1, 9, 7, 8, 4, 6, 5,
    ]);
    expect(JSON.stringify(grid)).toEqual(before);
  });
  it("finds mixed case values and sorts item identifiers naturally", () => {
    expect(
      displayRows(grid, "ITEM1", { column: 0, descending: false })
    ).toEqual([3, 0, 6, 9, 7, 8]);
    expect(displayRows(grid, "99")).toEqual([2, 3]);
  });
});
