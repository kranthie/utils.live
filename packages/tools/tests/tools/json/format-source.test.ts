import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { jsonFormatter } from "../../../src/tools/json/formatter";
import { jsonMinify } from "../../../src/tools/json/minify";
import { jsonMinifyCode } from "../../../src/tools/code/json-minify-code";
import { jsonSortKeys } from "../../../src/tools/json/sort-keys";

describe("source-preserving JSON formatting", () => {
  const source = String.raw`{ "10": 9007199254740993, "2": 1.2300e+400, "x": -0, "\u0078": "a  b\t\\\"c" }`;
  const compact = String.raw`{"10":9007199254740993,"2":1.2300e+400,"x":-0,"\u0078":"a  b\t\\\"c"}`;

  it.each([jsonMinify, jsonMinifyCode, jsonFormatter])(
    "keeps every literal and duplicate key in $meta.id",
    async (tool) => {
      const result = await executeTool(
        tool,
        { input: source },
        tool === jsonFormatter ? { indent: 0 } : undefined
      );
      expect(result).toMatchObject({
        success: true,
        data: { output: compact },
      });
    }
  );

  it("preserves duplicate keys and their order during indentation", async () => {
    const result = await executeTool(jsonFormatter, {
      input: '{"b":0,"b":9007199254740993}',
    });
    expect(result).toMatchObject({
      success: true,
      data: { output: '{\n  "b": 0,\n  "b": 9007199254740993\n}' },
    });
  });

  it("preserves exact values and special names while sorting nested objects", async () => {
    const result = await executeTool(
      jsonFormatter,
      { input: '[{"x":9007199254740993,"__proto__":1.00}]' },
      { indent: 0, sortKeys: true }
    );
    expect(result).toMatchObject({
      success: true,
      data: { output: '[{"__proto__":1.00,"x":9007199254740993}]' },
    });
  });

  it.each([jsonFormatter, jsonSortKeys])(
    "flags ambiguous decoded keys before sorting in $meta.id",
    async (tool) => {
      const result = await executeTool(
        tool,
        { input: source },
        tool === jsonFormatter ? { sortKeys: true } : undefined
      );
      expect(result.success).toBe(false);
      if (!result.success)
        expect(result.error.message).toContain("duplicate key");
    }
  );
});
