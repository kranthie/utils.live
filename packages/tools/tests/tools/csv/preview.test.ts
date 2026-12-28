import { describe, it, expect } from "vitest";
import {
  previewDelimited,
  firstRecord,
  conditionFor,
  parseCondition,
} from "../../../src/tools/csv/preview";
import { csvFilter } from "../../../src/tools/csv/filter";
import { csvViewer } from "../../../src/tools/csv/viewer";
import { executeTool } from "../../../src/core/executor";

describe("CSV display data", () => {
  it("keeps long identifiers, duplicate headings, blank headings and multiline fields", () => {
    const report =
      'id;id;;"item;code"\r\n0007;9007199254740993123;;"left\nright"\r\n2;3';
    const grid = previewDelimited(report, { delimiter: ";", header: true }, 1)!;
    expect(grid.columns).toEqual(["id", "id", "", "item;code"]);
    expect(firstRecord(report, ";")).toEqual(grid.columns);
    expect(grid.rows).toEqual([
      ["0007", "9007199254740993123", "", "left\nright"],
    ]);
    expect(grid.total).toBe(2);
  });
  it("retains first rows without headers", () => {
    expect(
      previewDelimited("A,B,\n,,", { delimiter: ",", header: false })?.rows
    ).toEqual([
      ["A", "B", ""],
      ["", "", ""],
    ]);
  });
  it("never interprets quotes in generated tab-separated values", () => {
    expect(
      previewDelimited('a\tb\nc\t"quoted"', {
        delimiter: "\t",
        tsv: true,
        header: true,
      })?.rows
    ).toEqual([["c", '"quoted"']]);
  });
  it("rejects oversized rectangular previews before allocating padded rows", async () => {
    const result = await executeTool(csvViewer, {
      input: "name\n" + ",".repeat(21_000) + "\nvalue".repeat(99),
    });
    expect(result.success).toBe(false);
    expect(result).toMatchObject({
      error: {
        message:
          "The table is too large to align. Lower the row limit or select fewer columns.",
      },
    });
  });
  it("retains ragged rows in the viewer without padding every row to a large field", async () => {
    const field = "x".repeat(5000);
    const result = await executeTool(
      csvViewer,
      { input: "a,b\n001,002,extra\n003," + field + "\n005,006\n007,008" },
      { limit: 3 }
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        columns: ["a", "b", ""],
        columnCount: 3,
        rowCount: 4,
        rows: [
          ["001", "002", "extra"],
          ["003", field],
          ["005", "006"],
        ],
      },
    });
    if (!result.success) throw new Error(result.error.message);
    const text = String((result.data as { output: string }).output);
    expect(text).toContain(field);
    expect(text).toContain("extra");
    expect(text.length).toBeLessThan(6000);
  });
});

describe("CSV condition builder", () => {
  it("selects exact IDs, including headers with spaces, operators and quotes", async () => {
    const column = 'key = "id" >';
    const filter = conditionFor(column, "==", "001");
    expect(parseCondition(filter)).toEqual({
      column,
      operator: "==",
      quoted: true,
      value: "001",
    });
    const input = '"key = ""id"" >",name\n001,Ada\n1,Lee';
    const result = await executeTool(csvFilter, { input }, { filter });
    expect(result).toMatchObject({
      success: true,
      data: { filteredCount: 1 },
    });
    if (!result.success) throw new Error(result.error.message);
    expect((result.data as { output: string }).output).toContain("001,Ada");
  });
  it("treats comparison signs in a contains value as text", () => {
    expect(parseCondition('expr contains "x > 2"')).toEqual({
      column: "expr",
      operator: "contains",
      value: "x > 2",
      quoted: true,
    });
  });
  it("keeps raw unquoted filters and blank literals", () => {
    expect(parseCondition("full name StartsWith Ada")).toEqual({
      column: "full name",
      operator: "startsWith",
      value: "Ada",
      quoted: false,
    });
    expect(parseCondition('"" == ""')).toEqual({
      column: "",
      operator: "==",
      value: "",
      quoted: true,
    });
    expect(parseCondition("0>=100")).toEqual({
      column: "0",
      operator: ">=",
      value: "100",
      quoted: false,
    });
  });
});
