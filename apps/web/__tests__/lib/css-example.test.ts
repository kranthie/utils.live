import { describe, expect, it } from "vitest";
import { executeTool, getAllTools } from "@utils-live/tools";
import { cssExample, isCssDesigner } from "@/lib/tools/css-example";
import { exampleResult } from "@/lib/tools/workspace-formats";

describe("CSS downloads", () => {
  const designs = getAllTools().filter((t) => isCssDesigner(t.meta.id));
  it("covers each visual generator", () => expect(designs).toHaveLength(5));
  it.each(designs)(
    "$meta.id publishes the CSS developers get in the preview",
    async (tool) => {
      const { id, examples } = tool.meta;
      const sample = examples![0]!;
      const result = await executeTool(tool, sample.input, sample.options);
      if (!result.success) throw new Error(result.error.message);
      if (!isCssDesigner(id)) throw new Error("Expected CSS generator");
      const demo = cssExample(id, result.data as Record<string, unknown>);
      expect(demo.css).toBe(exampleResult(id, sample.output));
      expect(demo.css).not.toContain("<");
      expect(demo.markup.startsWith("<div ")).toBe(true);
      expect(demo.html).not.toContain("<script");
      expect(demo.html).toContain("default-src 'none'");
    }
  );
  it("accepts only the generator's own style and markup slots", () => {
    expect(() =>
      cssExample("css/box-shadow", { output: "</style>" })
    ).toThrow();
    expect(() =>
      cssExample("css/grid-generator", { css: "", html: "<span>Item</span>" })
    ).toThrow();
  });
});
