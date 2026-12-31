import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  jsonFlatten,
  jsonUnflatten,
  jsonRemoveNulls,
  jsonSizeAnalyzer,
  jsonMinify,
} from "../../../src/tools/json";

describe("lossless path conversions", () => {
  it.each([
    '{"a.b":1,"a":{"b":2},"x[0]":3,"":{"":4},"x":[true]}',
    '{"__proto__":{"a":1},"prototype":{},"constructor":{"title":2},"toString":3}',
    '[{"id":9007199254740993,"price":0.30000000000000001},[-0,1e9999,"\\u0061"]]',
    '{"a":{"\\".x]":1,"line\\nbreak":true},"items[0]":[]}',
    "[]",
    "{}",
    "null",
    "false",
    "0",
    '"root"',
  ])("round trips %s", async (input) => {
    const result = await executeTool<{ output: string }>(jsonFlatten, {
      input,
    });
    if (!result.success) throw new Error(result.error.message);
    const restored = await executeTool(
      jsonUnflatten,
      { input: result.data.output },
      { indent: 0 }
    );
    expect(restored).toMatchObject({ success: true, data: { output: input } });
  });

  it("keeps delimiter boundaries unambiguous with a custom separator", async () => {
    const input =
      '{"a:":{"b":1},"a":{"::b":2},"users":[{"details":{"code":3}}]}';
    const flat = await executeTool<{ output: string }>(
      jsonFlatten,
      { input },
      { delimiter: "::" }
    );
    if (!flat.success) throw new Error(flat.error.message);
    expect(flat.data.output).toContain("users[0]::details::code");
    expect(
      await executeTool(
        jsonUnflatten,
        { input: flat.data.output },
        { delimiter: "::", indent: 0 }
      )
    ).toMatchObject({ data: { output: input } });
  });

  it("keeps source values intact at the depth limit and when arrays stay together", async () => {
    const input = '{"a":{"b":1234567890123456789},"c":[-0,1e0]}';
    for (const options of [{ maxDepth: 1 }, { flattenArrays: false }]) {
      const result = await executeTool<{ output: string }>(
        jsonFlatten,
        { input },
        options
      );
      if (!result.success) throw new Error(result.error.message);
      expect(
        await executeTool(
          jsonUnflatten,
          { input: result.data.output },
          { indent: 0 }
        )
      ).toMatchObject({ data: { output: input } });
    }
  });

  it("rejects duplicate decoded names before combining paths", async () => {
    expect(
      await executeTool(jsonFlatten, {
        input: '{"id":{"a":1},"\\u0069d":{"b":2}}',
      })
    ).toMatchObject({
      success: false,
      error: { code: "INPUT_INVALID_FORMAT" },
    });
  });

  it.each([
    '{"a.b":1,"a":2}',
    '{"a":null,"a.b":2}',
    '{"a[0]":0,"a.x":1}',
    '{"a.b":1,"a[b]":2}',
    '{"a":1,"a":2}',
    '{"":1,"a":2}',
    '{"x[-1]":1}',
    '{"a[2oops]":1}',
    '{"a[":1}',
    '{"a..b":1}',
  ])("rejects conflicting or malformed paths %s", async (input) => {
    expect(await executeTool(jsonUnflatten, { input })).toMatchObject({
      success: false,
      error: { code: "JSON_INVALID_PATH" },
    });
  });

  it("rejects empty delimiters before scanning the path", async () => {
    expect(
      await executeTool(jsonUnflatten, { input: '{"a":1}' }, { delimiter: "" })
    ).toMatchObject({ success: false });
  });

  it("bounds sparse expansion and depth", async () => {
    for (const key of ["a[1000000000]", "x.".repeat(256) + "end"]) {
      expect(
        await executeTool(jsonUnflatten, {
          input: JSON.stringify({ [key]: 1 }),
        })
      ).toMatchObject({ success: false, error: { code: "LIMIT_SIZE" } });
    }
  });
});

describe("source-based JSON analysis", () => {
  it("measures original tokens in UTF-8, including repeated names", async () => {
    const input =
      '{ "a.b": {"city":"東京"}, "n":1e99999, "n":-0, "s":"\\u0061", "x":"🦊" }';
    const result = await executeTool(jsonSizeAnalyzer, { input });
    const minified = await executeTool<{ minifiedSize: number }>(jsonMinify, {
      input,
    });
    if (!minified.success) throw new Error(minified.error.message);
    expect(result).toMatchObject({
      data: {
        keyCount: 6,
        numberCount: 2,
        minifiedSize: minified.data.minifiedSize,
        largestKeys: [
          { path: '["a.b"]', size: 17 },
          { path: '["a.b"].city', size: 8 },
          { path: "s", size: 8 },
          { path: "n", size: 7 },
          { path: "x", size: 6 },
        ],
      },
    });
  });

  it("retains every surviving token and a valid root when pruning", async () => {
    const input =
      '{"n":null,"n":-0,"id":9007199254740993,"id":1e900,"__proto__":"\\u0061","empty":[null]}';
    expect(
      await executeTool(
        jsonRemoveNulls,
        { input },
        { removeEmptyArrays: true, indent: 0 }
      )
    ).toMatchObject({
      data: {
        output:
          '{"n":-0,"id":9007199254740993,"id":1e900,"__proto__":"\\u0061"}',
        removedCount: 3,
      },
    });
    expect(
      await executeTool(
        jsonRemoveNulls,
        { input: '{"a":null}' },
        { removeEmptyObjects: true }
      )
    ).toMatchObject({ data: { output: "{}", removedCount: 1 } });
  });
});
