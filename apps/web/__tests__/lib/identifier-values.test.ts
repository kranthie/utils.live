import { it, describe, expect } from "vitest";
import { identifierValues } from "@/lib/tools/identifier-values";

describe("individual identifiers", () => {
  it.each([
    ["space", " "],
    ["newline", "\n"],
    ["tab", "\t"],
    ["comma", ", "],
  ] as const)(
    "preserves all digits and repeated values for %s",
    (separator, join) => {
      const values = ["0002", "9207199254740993123", "0002"];
      expect(
        identifierValues("identifiers/bulk-id-generator", values.join(join), {
          separator,
          count: 3,
        })
      ).toEqual(values);
    }
  );
  it("never infers IDs from another tool or splits an ambiguous payload", () => {
    expect(
      identifierValues("text/formatter", "a\nb", { count: 2 })
    ).toBeUndefined();
    expect(
      identifierValues("identifiers/nanoid-generator", "a\nb\nc", { count: 2 })
    ).toBeUndefined();
    expect(
      identifierValues("identifiers/nanoid-generator", " a\nb ", { count: 2 })
    ).toEqual([" a", "b "]);
    expect(
      identifierValues("identifiers/uuid-v5-generator", "string", {})
    ).toEqual(["string"]);
  });
});
