import { describe, it, expect } from "vitest";
import yaml from "js-yaml";
import { executeTool } from "../../../src/core/executor";
import {
  yamlToJson,
  yamlSplitter,
  yamlSortKeys,
  yamlDiff,
  yamlLint,
  yamlFormatter,
  yamlMinify,
  yamlMerge,
  yamlPathQuery,
  yamlToXml,
} from "../../../src/tools/yaml";

describe("YAML scalar and document boundaries", () => {
  it("allows repeated header keys in separate CRLF documents", async () => {
    const input = "kind: Service\r\n---\r\nkind: Deployment\r\n";
    expect(await executeTool(yamlLint, { input })).toMatchObject({
      data: { valid: true, issues: [], documentCount: 2 },
    });
  });

  it("uses the parser's one-based location for repeated keys inside a document", async () => {
    const input = "service:\n  name: one\n  name: two";
    expect(await executeTool(yamlLint, { input })).toMatchObject({
      data: {
        valid: false,
        issues: [{ line: 3, column: 3, severity: "error" }],
      },
    });
  });

  it("keeps timestamps, binary data and special names when sorting", async () => {
    const input =
      "z: 2026-04-01\na:\n  __proto__: active\n  bytes: !!binary YWJj";
    const sorted = await executeTool<{ output: string }>(yamlSortKeys, {
      input,
    });
    if (!sorted.success) throw new Error(sorted.error.message);
    expect(yaml.load(sorted.data.output)).toEqual(yaml.load(input));
  });

  it("compares dates by time and reports a change to or from quoted text", async () => {
    const input1 = "run: 2026-02-05";
    for (const [input2, type] of [
      ["run: 2026-02-06", "changed"],
      ["run: '2026-02-05'", "type_changed"],
    ]) {
      expect(await executeTool(yamlDiff, { input1, input2 })).toMatchObject({
        data: { identical: false, differences: [{ path: "$.run", type }] },
      });
    }
    expect(
      await executeTool(yamlDiff, {
        input1,
        input2: "run: 2026-02-05T00:00:00Z",
      })
    ).toMatchObject({ data: { identical: true } });
  });

  it.each(["9007199254740993", ".NaN", "-.Inf"])(
    "does not silently rewrite %s in JSON exports",
    async (value) => {
      const input = "id: " + value;
      expect(await executeTool(yamlToJson, { input })).toMatchObject({
        success: false,
        error: { code: "INPUT_INVALID_FORMAT" },
      });
      expect(
        await executeTool(
          yamlSplitter,
          { input: "---\nlabel: a\n---\n" + input },
          { outputFormat: "json" }
        )
      ).toMatchObject({
        success: false,
        error: { code: "INPUT_INVALID_FORMAT" },
      });
      expect(
        await executeTool(
          yamlToJson,
          { input: "id: '" + value + "'" },
          { indent: 0, sortKeys: true }
        )
      ).toMatchObject({ data: { output: JSON.stringify({ id: value }) } });
    }
  );

  it("always returns valid JSON for empty input", async () => {
    expect(await executeTool(yamlToJson, { input: "" })).toMatchObject({
      data: { output: "null" },
    });
  });

  it.each([
    "id: 9007199254740993",
    "9007199254740993: entry",
    "ids: [0x20000000000001]",
  ])("refuses unsafe YAML mapping keys and values in %s", async (input) => {
    for (const tool of [
      yamlToJson,
      yamlToXml,
      yamlSortKeys,
      yamlMinify,
      yamlPathQuery,
      yamlFormatter,
      yamlSplitter,
    ]) {
      expect(await executeTool(tool, { input })).toMatchObject({
        success: false,
        error: { code: "INPUT_INVALID_FORMAT" },
      });
    }
    for (const tool of [yamlMerge, yamlDiff]) {
      expect(
        await executeTool(tool, { input1: "id: 1", input2: input })
      ).toMatchObject({
        success: false,
        error: { code: "INPUT_INVALID_FORMAT" },
      });
    }
  });
  it("never identifies two rounded IDs as equal and accepts the quoted forms", async () => {
    const first = "9007199254740992";
    const second = "9007199254740993";
    expect(
      await executeTool(yamlDiff, {
        input1: "id: " + first,
        input2: "id: " + second,
      })
    ).toMatchObject({
      success: false,
      error: { code: "INPUT_INVALID_FORMAT" },
    });
    expect(
      await executeTool(yamlDiff, {
        input1: "id: '" + first + "'",
        input2: "id: '" + second + "'",
      })
    ).toMatchObject({
      data: {
        identical: false,
        differences: [{ path: "$.id", oldValue: first, newValue: second }],
      },
    });
    expect(
      await executeTool(yamlSplitter, { input: "---\nid: '" + second + "'" })
    ).toMatchObject({ data: { documents: ["id: '" + second + "'\n"] } });
  });
  it("distinguishes a dotted key from a nested path", async () => {
    const input1 = "a.b: 1\na:\n  b: 2";
    const input2 = "a.b: 3\na:\n  b: 4";
    expect(await executeTool(yamlDiff, { input1, input2 })).toMatchObject({
      data: { differences: [{ path: '$["a.b"]' }, { path: "$.a.b" }] },
    });
  });
  it("keeps typed YAML scalars and explicit keys in a unique-list merge", async () => {
    const input1 = "date: 2026-03-01\nlist: [2025-03-01, .inf, null]\n";
    const input2 =
      "date: 2026-04-01\nlist: [2025-03-01, -.inf, '2025-03-01']\n__proto__: value";
    const result = await executeTool<{ output: string }>(
      yamlMerge,
      { input1, input2 },
      { arrayMerge: "unique" }
    );
    if (!result.success) throw new Error(result.error.message);
    const parsed = yaml.load(result.data.output) as Record<string, unknown>;
    expect(parsed.date).toEqual(new Date("2026-04-01"));
    expect(parsed.list).toEqual([
      new Date("2025-03-01"),
      Infinity,
      null,
      -Infinity,
      "2025-03-01",
    ]);
    expect(Object.hasOwn(parsed, "__proto__")).toBe(true);
    expect(parsed["__proto__"]).toBe("value");
  });
  it("only returns path values present in the data", async () => {
    expect(
      await executeTool(
        yamlPathQuery,
        { input: "name: sample" },
        { query: "constructor" }
      )
    ).toMatchObject({ data: { found: false } });
  });

  it("exports root sequences as one document with ISO timestamps and base64 content", async () => {
    const input = "- 2026-01-01\n- 2026-01-01T03:00:00+01:00\n- !!binary SGk=";
    const output =
      "<timeline>\n  <entry>2026-01-01T00:00:00.000Z</entry>\n  <entry>2026-01-01T02:00:00.000Z</entry>\n  <entry>SGk=</entry>\n</timeline>";
    expect(
      await executeTool(
        yamlToXml,
        { input },
        { declaration: false, rootName: "timeline", arrayNodeName: "entry" }
      )
    ).toMatchObject({ data: { output } });
    expect(
      await executeTool(yamlToXml, { input: "bad key: first" })
    ).toMatchObject({
      success: false,
      error: { code: "INPUT_INVALID_FORMAT" },
    });
  });

  it("sorts numeric-looking mapping names alphabetically without sorting nested keys in shallow mode", async () => {
    const input = "z: last\n2: two\n10: ten\na: {z: last, a: first}";
    expect(
      await executeTool(yamlSortKeys, { input }, { deep: false })
    ).toMatchObject({
      data: {
        output: "'10': ten\n'2': two\na:\n  z: last\n  a: first\nz: last\n",
      },
    });
    expect(
      await executeTool(yamlSortKeys, { input }, { order: "desc" })
    ).toMatchObject({
      data: {
        output: "z: last\na:\n  z: last\n  a: first\n'2': two\n'10': ten\n",
      },
    });
  });
  it("resolves escaped mapping names and never treats partial paths as complete", async () => {
    const input = "a:\n  b: value\n  'x\"y.z': exact";
    for (const query of ["a..b", "a.b]", "a.b[", "[]", "$."])
      expect(
        await executeTool(yamlPathQuery, { input }, { query })
      ).toMatchObject({ data: { found: false, output: "" } });
    expect(
      await executeTool(yamlPathQuery, { input }, { query: '$.a["x\\"y.z"]' })
    ).toMatchObject({ data: { found: true, output: "exact\n" } });
  });

  it.each([
    "0.10000000000000001",
    "1.0000000000000001",
    "1e-400",
    "&rate 0.1234567890123456789",
  ])(
    "reports decimal precision loss in %s before returning a rounded YAML value",
    async (literal) => {
      const input = "rate: " + literal;
      expect(await executeTool(yamlToJson, { input })).toMatchObject({
        success: false,
        error: { code: "INPUT_INVALID_FORMAT" },
      });
      expect(
        await executeTool(yamlDiff, { input1: input, input2: "rate: 0" })
      ).toMatchObject({
        success: false,
        error: { code: "INPUT_INVALID_FORMAT" },
      });
    }
  );
  it("accepts exact decimal equivalents, explicit float tags, separators and aliases", async () => {
    const input =
      "values: [&rate +1.20, *rate, .50, !!float '2.0', 1_000.0, 1.25e-3, 0x20]";
    expect(
      await executeTool(yamlToJson, { input }, { indent: 0 })
    ).toMatchObject({
      data: { output: '{"values":[1.2,1.2,0.5,2,"1_000.0",0.00125,32]}' },
    });
  });
});
