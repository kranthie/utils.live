import { describe, expect, it } from "vitest";
import {
  indexJson,
  jsonPointer,
  visibleJsonRows,
} from "@/lib/tools/json-explorer";

describe("JSON explorer", () => {
  it("selects escaped keys, arrays, empty names and exact numeric literals by offset", () => {
    const input =
      '{"a~/":[{"":{"id":9007199254740993,"label":"\\u0061lpha"}}]}';
    const rows = indexJson(input, 10, true)!;
    const id = rows.find((row) => row.key === "id")!;
    expect(jsonPointer(rows, id)).toBe("/a~0~1/0//id");
    expect(input.slice(id.start, id.start + id.length)).toBe(
      "9007199254740993"
    );
    expect(rows.find((row) => row.key === "label")!.search).toContain("alpha");
    expect(jsonPointer(rows, rows[0]!)).toBe("");
    expect(visibleJsonRows(rows, new Set([0])).map((row) => row.key)).toEqual([
      "",
      "a~/",
    ]);
  });
  it("marks both duplicate paths, including their descendants, as ambiguous", () => {
    const rows = indexJson(
      '{"A":{"k":1},"\\u0041":{"k":2},"__proto__":true}',
      10,
      true
    )!;
    expect(rows.map((row) => row.ambiguous)).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(rows[2]!.search).toContain("1");
    expect(rows[4]!.search).toContain("2");
  });
  it("keeps depth-limited and hidden values out of search", () => {
    const rows = indexJson(
      '{"outer":{"secret":"never"},"public":"hidden"}',
      1,
      false
    )!;
    expect(rows).toHaveLength(3);
    expect(rows[1]!.limited).toBe(true);
    expect(rows.some((row) => row.search.includes("hidden"))).toBe(false);
    expect(rows.some((row) => row.search.includes("secret"))).toBe(false);
  });
  it("handles root literals and falls back on outsized or invalid documents", () => {
    expect(indexJson("null", 1, true)?.[0]?.type).toBe("null");
    expect(indexJson("0", 1, true)?.[0]?.type).toBe("number");
    expect(indexJson("false", 1, true)?.[0]?.type).toBe("boolean");
    expect(indexJson('"' + "x".repeat(2_000_000) + '"', 1, true)).toBeNull();
    expect(indexJson("[" + "0,".repeat(50_000) + "0]", 10, true)).toBeNull();
    expect(
      indexJson("[".repeat(10_000) + "0" + "]".repeat(10_000), 10, true)
    ).toBeNull();
    expect(indexJson("{", 1, true)).toBeNull();
  });
});
