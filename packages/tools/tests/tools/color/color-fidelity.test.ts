import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  colorDistance,
  colorMixer,
  colorNameToHex,
  colorShades,
  colorTints,
  gradientGenerator,
  hexToColorName,
  hslToHexTool,
  paletteGenerator,
  randomColor,
} from "../../../src/tools/color";
import {
  CSS_COLORS,
  parseColorInput,
  rgbToHex,
} from "../../../src/tools/color/color-utils";

describe("CSS colors", () => {
  it("accepts all 148 opaque CSS names without changing reverse matches", async () => {
    expect(Object.keys(CSS_COLORS)).toHaveLength(148);
    for (const [name, hex] of Object.entries(CSS_COLORS)) {
      expect(rgbToHex(parseColorInput(name))).toBe(hex);
      expect(
        await executeTool(colorNameToHex, { input: name.toUpperCase() })
      ).toMatchObject({
        success: true,
        data: { output: hex },
      });
      if (name.endsWith("grey")) {
        const canonical = name.replace("grey", "gray");
        expect(hex).toBe(CSS_COLORS[canonical]);
        expect(await executeTool(hexToColorName, { input: hex })).toMatchObject(
          {
            success: true,
            data: { output: canonical + " (exact match)" },
          }
        );
      }
    }
  });

  it.each([".5turn", "1.5turn", "-200grad", "3.141592653589793rad", "180deg"])(
    "converts %s to cyan",
    async (angle) => {
      expect(
        await executeTool(hslToHexTool, { input: `hsl(${angle} 100% 50%)` })
      ).toMatchObject({
        success: true,
        data: { output: "#00FFFF" },
      });
    }
  );

  it("only accepts fully opaque hex alpha", () => {
    expect(rgbToHex(parseColorInput("#0acf"))).toBe("#00AACC");
    expect(rgbToHex(parseColorInput("#00AaCCfF"))).toBe("#00AACC");
    for (const value of ["#0ac0", "#0ace", "#00aacc0f", "#00aaccfe"]) {
      expect(() => parseColorInput(value)).toThrow(/opaque/);
    }
  });
});

describe("palette calculations", () => {
  it("distinguishes two nearby colors with a nonzero Delta E below 1", async () => {
    const result = await executeTool<{ modified: string }>(colorDistance, {
      input1: "#000",
      input2: "#010101",
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.modified).toContain(
      "Delta E: 0.27\nPerception: Almost identical"
    );
  });

  it.each([
    ["srgb", 0.5, "50%", "#808080"],
    ["srgb-linear", 0.5, "50%", "#BCBCBC"],
    ["srgb-linear", 0.125, "12.5%", "#636363"],
    ["srgb-linear", 0, "0%", "#000000"],
    ["srgb-linear", 1, "100%", "#FFFFFF"],
  ] as const)(
    "interpolates in %s at %s",
    async (interpolation, ratio, label, hex) => {
      const result = await executeTool<{ modified: string }>(
        colorMixer,
        { input1: "black", input2: "white" },
        { interpolation, ratio }
      );
      if (!result.success) throw new Error(result.error.message);
      expect(result.data.modified).toContain(hex);
      expect(result.data.modified).toContain(label);
    }
  );

  it("centers monochromatic swatches on the requested base lightness", async () => {
    expect(
      await executeTool(paletteGenerator, {
        count: 3,
        harmony: "monochromatic",
        hue: 0,
        saturation: 100,
        lightness: 25,
      })
    ).toMatchObject({
      success: true,
      data: { output: "#330000\n#800000\n#FF6666" },
    });
  });

  it("rejects fractional counts before creating extra colors or stops past 100%", async () => {
    for (const tool of [randomColor, paletteGenerator]) {
      expect((await executeTool(tool, { count: 3.5 })).success).toBe(false);
    }
    for (const tool of [colorShades, colorTints]) {
      expect(
        (await executeTool(tool, { input: "#369" }, { count: 3.5 })).success
      ).toBe(false);
    }
    expect((await executeTool(gradientGenerator, { steps: 3.5 })).success).toBe(
      false
    );
  });
});
