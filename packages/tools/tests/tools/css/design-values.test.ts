import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { cssGradientGenerator } from "../../../src/tools/css/gradient-generator";
import { cssBoxShadow } from "../../../src/tools/css/box-shadow";
import { cssGridGenerator } from "../../../src/tools/css/grid-generator";
import { cssFlexboxGenerator } from "../../../src/tools/css/flexbox-generator";
import { gradientStops } from "../../../src/tools/css/design-values";

describe("CSS designer", () => {
  it("keeps colors, functions and positions separate", () => {
    expect(
      gradientStops(
        " rgba(0, 0, 0, .2) 10% 15%, color-mix(in srgb, red, var(--end, blue)) calc(60% + 5px), #fff "
      )
    ).toEqual([
      { color: "rgba(0, 0, 0, .2)", position: "10% 15%" },
      {
        color: "color-mix(in srgb, red, var(--end, blue))",
        position: "calc(60% + 5px)",
      },
      { color: "#fff", position: "" },
    ]);
  });
  it.each([
    ["linear", "", "linear-gradient(to right, "],
    ["radial", "to right", "radial-gradient(circle at center, "],
    ["radial", "ellipse at top left", "radial-gradient(ellipse at top left, "],
    ["conic", "to right", "conic-gradient(from 0deg, "],
    ["conic", "45deg", "conic-gradient(from 45deg, "],
    [
      "conic",
      "from 30deg at 25% 25%",
      "conic-gradient(from 30deg at 25% 25%, ",
    ],
    ["conic", "at center", "conic-gradient(at center, "],
  ])(
    "formats %s %s with a plain fallback color",
    async (type, direction, prefix) => {
      const colors = "rgba(1, 2, 3, .5) 0%, #234 85%";
      const r = await executeTool(cssGradientGenerator, {
        type,
        direction,
        colors,
      });
      if (!r.success) throw new Error(r.error.message);
      const { output } = r.data as { output: string };
      expect(output).toContain("background: rgba(1, 2, 3, .5);");
      expect(output).toContain("background: " + prefix + colors + ");");
      expect(output).not.toContain("from from ");
    }
  );
  it.each([
    "#fff",
    "rgb(1,2,3)",
    "red,,blue",
    "red,",
    "rgb(0,1,2, blue",
    "blue), white",
    "red,blue; color: green",
  ])("rejects an unfinished or multi-property value %s", async (colors) => {
    expect((await executeTool(cssGradientGenerator, { colors })).success).toBe(
      false
    );
  });
  it("requires a single value for shadows and templates", async () => {
    expect(
      (await executeTool(cssBoxShadow, { color: "red; color: green" })).success
    ).toBe(false);
    expect(
      (
        await executeTool(cssGridGenerator, {
          columnSizing: "custom",
          customColumns: "1fr; color: red",
        })
      ).success
    ).toBe(false);
  });
  it.each([cssGridGenerator, cssFlexboxGenerator])(
    "$meta.id separates markup from the stylesheet",
    async (tool) => {
      const r = await executeTool(tool, {});
      if (!r.success) throw new Error(r.error.message);
      const { css, html, output } = r.data as {
        css: string;
        html: string;
        output: string;
      };
      expect(css).not.toContain("<");
      expect(html).toMatch(/^<div class=".+">/);
      expect(output).toBe(css + "\n\n<!-- HTML -->\n" + html);
    }
  );
});
