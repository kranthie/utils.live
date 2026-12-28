import { describe, it, expect } from "vitest";
import { alignLines, changedSpan } from "@/lib/tools/line-diff";

describe("paired lines", () => {
  it("aligns insertions, replacements and removals at the next shared line", () => {
    const aligned = alignLines("A\nB\nC\nD\nE", "A\nx\nB\nz\nD")!;
    expect(
      aligned.map((row) => [row.left?.text, row.right?.text, row.changed])
    ).toEqual([
      ["A", "A", false],
      [undefined, "x", true],
      ["B", "B", false],
      ["C", "z", true],
      ["D", "D", false],
      ["E", undefined, true],
    ]);
    expect(aligned[2]?.left?.number).toBe(2);
    expect(aligned[2]?.right?.number).toBe(3);
  });
  it("retains both texts even with repeated or blank lines or mixed line endings", () => {
    const values = [
      "a\na\n\nb\n",
      "\n\na\nx",
      "b",
      "\n",
      "a\r\nb",
      "x\nb\nb\na",
      "",
    ];
    for (const a of values)
      for (const b of values) {
        const rows = alignLines(a, b)!;
        expect(
          rows.flatMap((r) => (r.left ? [r.left.text] : [])).join("\n")
        ).toBe(a);
        expect(
          rows.flatMap((r) => (r.right ? [r.right.text] : [])).join("\n")
        ).toBe(b);
        for (const r of rows)
          expect(r.changed).toBe(r.left?.text !== r.right?.text);
      }
  });
  it("bounds work on unrelated inputs while handling a localized change in a long file", () => {
    const a = "alpha\n".repeat(2000);
    const b = "beta\n".repeat(2000);
    expect(alignLines(a, b)).toBeNull();
    expect(
      alignLines(a + "foo\n" + b, a + "bar\n" + b)?.filter((r) => r.changed)
    ).toHaveLength(1);
    expect(alignLines(a.repeat(6), "one")).toBeNull();
  });
  it("highlights the changed part and keeps surrogate pairs intact", () => {
    expect(changedSpan("port = 8080;", "port = 3000;")).toEqual([
      "port = ",
      "808",
      "0;",
    ]);
    expect(changedSpan("old 😁 !", "old 😂 !")).toEqual(["old ", "😁", " !"]);
    expect(changedSpan("a", "abc")).toEqual(["a", "", ""]);
  });
});
