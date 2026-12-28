import { describe, it, expect } from "vitest";
import { parseHex } from "@utils-live/tools/color-utils";
import { getTool } from "@/lib/tools/get-tool";
import { getToolVariant } from "@/app/[locale]/tools/[category]/[tool]/layouts/utils";
import { presentStandardResult } from "@/lib/tools/standard-result";
import {
  asCssVariables,
  readColor,
  readStrip,
  writeColor,
} from "@/lib/tools/color-workspace";

describe("color controls", () => {
  it.each([
    "hex-to-rgb",
    "rgb-to-hex",
    "hsl-to-rgb",
    "cmyk-to-rgb",
    "color-picker",
  ])(
    "round-trips picker channels through %s without whole-percentage rounding",
    (slug) => {
      for (const hex of [
        "#000",
        "#fff",
        "#eef",
        "#fffeff",
        "#ff0001",
        "#030926",
        "#0D9488",
        "#272428",
        "#888",
      ]) {
        const value = parseHex(hex);
        const id = "color/" + slug;
        expect(readColor(id, writeColor(id, value))).toEqual(value);
      }
    }
  );
  it.each(["contrast-checker", "color-distance", "color-mixer"])(
    "renders %s as a pair with one copyable report",
    (slug) => {
      const { meta, inputSchema } = getTool("color", slug)!;
      expect(getToolVariant(meta, inputSchema, ["diff"])).toBe("standard");
      expect(
        presentStandardResult(
          { original: "first", modified: "second" },
          meta.id
        ).output
      ).toBe("first\nsecond");
    }
  );
  it("preserves duplicate stops, formats and percentage labels", () => {
    const input =
      "CSS: radial-gradient(circle, #112233, #112233)\n\nColor Stops:\n  0%: #112233\n  100%: #112233";
    const data = readStrip(input)!;
    expect(data.gradient).toBe("radial-gradient(circle, #112233, #112233)");
    expect(data.colors.map((c) => c.label)).toEqual(["0%", "100%"]);
    expect(
      asCssVariables(readStrip("hsl(0, 100%, 50%)\nrgb(0, 0, 0)")!.colors)
    ).toBe(
      ":root {\n  --color-1: hsl(0, 100%, 50%);\n  --color-2: rgb(0, 0, 0);\n}"
    );
  });
  it("only paints known report shapes", () => {
    expect(
      readStrip(
        "CSS: url(https://example.com/bad)\n\nColor Stops:\n 0%: #FF0000"
      )
    ).toBeUndefined();
    expect(readStrip("#123ABC; padding: 5px")).toBeUndefined();
    expect(readColor("color/hex-to-hsl", "red")).toBeUndefined();
    expect(readColor("color/color-name-to-hex", "constructor")).toBeUndefined();
    expect(
      readStrip("Original: #FF0000\n\nTritanopia (no blue): #F20000")?.colors
    ).toHaveLength(2);
  });
});
