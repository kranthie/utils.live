import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  avroSchemaFormatter,
  avroViewer,
  hjsonToJson,
  iniFormatter,
  iniValidator,
  json5ToJson,
  jsoncStripper,
  jsonToIni,
  jsonToNdjson,
  jsonToToml,
  messagepackViewer,
  ndjsonParser,
  protobufViewer,
} from "../../../src/tools/data";

describe("record fidelity", () => {
  const event = '{"id":9223372036854775807,"id":1.00e-3,"note":"a:b,c\\nline"}';

  it("keeps source numbers, duplicate names and escaped newlines through an NDJSON round trip", async () => {
    const rows = await executeTool<{ output: string }>(jsonToNdjson, {
      input: "[" + event + ",false]",
    });
    expect(rows).toMatchObject({
      success: true,
      data: { output: event + "\nfalse", lineCount: 2 },
    });
    expect(
      await executeTool(
        ndjsonParser,
        { input: event + "\rfalse" },
        { indent: 0 }
      )
    ).toMatchObject({
      success: true,
      data: { output: "[" + event + ",false]", lineCount: 2 },
    });
  });

  it.each(["\n", "\r\n", "\r"])(
    "distinguishes a final %j delimiter from an empty record",
    async (eol) => {
      const input = event + eol + "false" + eol;
      const options = { skipEmpty: false, indent: 0 };
      expect(await executeTool(ndjsonParser, { input }, options)).toMatchObject(
        {
          success: true,
          data: { output: "[" + event + ",false]", lineCount: 2, errors: [] },
        }
      );
      expect(
        await executeTool(ndjsonParser, { input: input + eol }, options)
      ).toMatchObject({
        success: false,
        error: { line: 3 },
      });
      expect(
        await executeTool(
          ndjsonParser,
          { input: input + eol },
          { ...options, skipInvalid: true }
        )
      ).toMatchObject({
        success: true,
        data: { lineCount: 2, errors: [{ line: 3, error: "Empty line" }] },
      });
    }
  );

  it("adds optional spacing only outside strings", async () => {
    expect(
      await executeTool(
        jsonToNdjson,
        { input: '[{"a:b":"c,d","n":1}]' },
        { compact: false }
      )
    ).toMatchObject({
      success: true,
      data: { output: '{"a:b": "c,d", "n": 1}' },
    });
  });

  it("reports each rejected physical line, including empty lines if requested", async () => {
    const input = "1\r\n\r\nbad\r\n2";
    expect(
      await executeTool(
        ndjsonParser,
        { input },
        { skipInvalid: true, skipEmpty: false, indent: 0 }
      )
    ).toMatchObject({
      success: true,
      data: {
        lineCount: 2,
        output: "[1,2]",
        errors: [{ line: 2 }, { line: 3 }],
      },
    });
    expect(await executeTool(ndjsonParser, { input })).toMatchObject({
      success: false,
      error: { line: 3 },
    });
  });

  it("removes JSONC separators and comments only at syntax boundaries", async () => {
    const input =
      '{"value":"/*keep*/ ,} ,] //","ids":[9223372036854775807,/*ok*/],//ok\n}';
    expect(await executeTool(jsoncStripper, { input })).toMatchObject({
      success: true,
      data: {
        commentsRemoved: 2,
        output: '{"value":"/*keep*/ ,} ,] //","ids":[9223372036854775807]\n}',
      },
    });
  });

  it("locates an unterminated JSONC comment", async () => {
    expect(
      await executeTool(jsoncStripper, { input: "{\n/* broken" })
    ).toMatchObject({ success: false, error: { line: 2, column: 1 } });
  });

  it("lets callers choose what to do with non-finite JSON5 numbers", async () => {
    const input = "{cost:NaN,max:Infinity,min:-Infinity}";
    expect(
      await executeTool(
        json5ToJson,
        { input },
        { indent: 0, nonFinite: "string" }
      )
    ).toMatchObject({
      success: true,
      data: { output: '{"cost":"NaN","max":"Infinity","min":"-Infinity"}' },
    });
    expect(
      await executeTool(json5ToJson, { input }, { nonFinite: "reject" })
    ).toMatchObject({ success: false });
  });

  it("translates JSON5 syntax without collapsing duplicate fields or rounding numbers", async () => {
    const input =
      "{id:9007199254740993,id:2,a:0.10000000000000001,b:1e400,c:0x20000000000001,s:'π',}";
    expect(
      await executeTool(json5ToJson, { input }, { indent: 0 })
    ).toMatchObject({
      success: true,
      data: {
        output:
          '{"id":9007199254740993,"id":2,"a":0.10000000000000001,"b":1e400,"c":9007199254740993,"s":"π"}',
      },
    });
  });

  it("handles escaped JSON5 names, comments and signed fractional forms", async () => {
    const input =
      "{true:1,\\u0061:-0., x:/* measurement */+.45e2,NaN:-Infinity,foo:'//',}";
    expect(
      await executeTool(
        json5ToJson,
        { input },
        { indent: 0, nonFinite: "string" }
      )
    ).toMatchObject({
      success: true,
      data: {
        output: '{"true":1,"a":-0.0,"x":0.45e2,"NaN":"-Infinity","foo":"//"}',
      },
    });
  });

  it("keeps exact numbers and duplicate keys for strict JSON imported through HJSON", async () => {
    const input = '{"id":9007199254740993,"id":0.10000000000000001}';
    expect(
      await executeTool(hjsonToJson, { input }, { indent: 0 })
    ).toMatchObject({ success: true, data: { output: input } });
  });
  it.each([
    "id: 9007199254740993",
    "outer: { rate: 0.10000000000000001 }",
    "points: [3e-420]",
    "outer: {a: 1, a: 2}",
    "__proto__: value",
  ])("declines to lose HJSON data in %s", async (input) => {
    expect(await executeTool(hjsonToJson, { input })).toMatchObject({
      success: false,
    });
  });
  it("distinguishes numeric HJSON data from comments, strings and field names", async () => {
    const input =
      'key9007199254740993: 0\nlabel: "3e-400"\n# rate: 3e-400\nid: 0001';
    expect(
      await executeTool(hjsonToJson, { input }, { indent: 0 })
    ).toMatchObject({
      success: true,
      data: {
        output: '{"key9007199254740993":0,"label":"3e-400","id":"0001"}',
      },
    });
  });

  it("keeps exact Avro long defaults", async () => {
    const input =
      '{"type":"record","name":"Event","fields":[{"type":"long","name":"id","default":9223372036854775807}]}';
    const result = await executeTool<{ output: string }>(avroSchemaFormatter, {
      input,
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data.output).toContain("9223372036854775807");
  });
});

describe("configuration conversions", () => {
  it("keeps comments, empty sections, equals in values and consecutive assignments", async () => {
    const input =
      '; service\n[empty]\n[app]\nurl = "a=b#q" ; local\nid=001\nid=002\n';
    expect(
      await executeTool(iniFormatter, { input }, { spaceAroundEquals: true })
    ).toMatchObject({
      success: true,
      data: {
        output:
          '; service\n[empty]\n\n[app]\nurl = "a=b#q" ; local\nid = 001\nid = 002\n',
      },
    });
    expect(
      await executeTool(iniFormatter, { input }, { normalizeValues: true })
    ).toMatchObject({ success: true });
  });

  it("counts distinct dotted sections and treats repeated bracket keys as a list", async () => {
    const input = "role[]=a\rrole[]=b\r[app.a]\rport=80\r[app.b]\rport=81";
    const result = await executeTool<{ warnings?: string[] }>(iniValidator, {
      input,
    });
    expect(result).toMatchObject({
      success: true,
      data: { valid: true, keyCount: 3, sectionCount: 2 },
    });
    if (result.success) expect(result.data.warnings).toBeUndefined();
  });

  it("exports raw numeric text to INI and preserves signed 64-bit TOML IDs", async () => {
    const input = '{"id":9223372036854775807}';
    expect(await executeTool(jsonToIni, { input })).toMatchObject({
      success: true,
      data: { output: "id=9223372036854775807\n" },
    });
    expect(await executeTool(jsonToToml, { input })).toMatchObject({
      success: true,
      data: { output: "id = 9_223_372_036_854_775_807\n" },
    });
  });

  it.each([
    '{"a":[1,null,2]}',
    '{"n":9223372036854775808}',
    '{"n":0.100000000000000001}',
    '{"n":1,"\\u006e":2}',
  ])("rejects silent TOML data loss for %s", async (input) => {
    expect(await executeTool(jsonToToml, { input })).toMatchObject({
      success: false,
    });
  });

  it("retains empty INI sections at every nesting depth", async () => {
    expect(
      await executeTool(jsonToIni, { input: '{"a":{"b":{}},"foo":{},"x":1}' })
    ).toMatchObject({
      success: true,
      data: { output: "x=1\n\n[a.b]\n\n[foo]\n" },
    });
  });

  it.each(['{"foo[]":"value"}', '{"a=b":"value"}', '{"__proto__":"value"}'])(
    "reports ambiguous INI field names in %s",
    async (input) => {
      expect(await executeTool(jsonToIni, { input })).toMatchObject({
        success: false,
      });
    }
  );

  it("rejects INI lists that would stringify objects into unreadable values", async () => {
    expect(
      await executeTool(jsonToIni, { input: '{"rows":[{"id":1}]}' })
    ).toMatchObject({ success: false });
  });
});

const bytes = (...values: number[]): { input: string } => ({
  input: btoa(String.fromCharCode(...values)),
});
describe("wire format boundaries", () => {
  it.each([
    [8],
    [8, 128],
    [8, ...Array<number>(9).fill(255), 2],
    [0x80, 0x80, 0x80, 0x80, 0x10, 1],
    [0xb, 0x14],
  ])(
    "rejects incomplete or oversized varints and mismatched groups %#",
    async (...values) => {
      expect(await executeTool(protobufViewer, bytes(...values))).toMatchObject(
        { success: false }
      );
    }
  );

  it("reports byte ranges and unsigned tag numbers", async () => {
    expect(
      await executeTool(
        protobufViewer,
        bytes(8, 128, 1, 248, 255, 255, 255, 15, 1)
      )
    ).toMatchObject({
      success: true,
      data: {
        fields: [
          { byteOffset: 0, byteLength: 3, fieldNumber: 1 },
          { byteOffset: 3, byteLength: 6, fieldNumber: 536870911 },
        ],
      },
    });
  });

  it.each([
    [0xcc],
    [0xa2, 65],
    [0xc4, 2, 65],
    [0xd4, 1],
    [0xa1, 255],
    [0x82, 1, 2, 1, 3],
  ])("reports malformed MessagePack values %#", async (...values) => {
    expect(
      await executeTool(messagepackViewer, bytes(...values))
    ).toMatchObject({ success: false });
  });

  it("preserves trailing stream values and signed extension types alongside the first value", async () => {
    expect(
      await executeTool(
        messagepackViewer,
        bytes(42, 0xd5, 255, 1, 2, 0xc7, 3, 1, 65, 66, 67)
      )
    ).toMatchObject({
      success: true,
      data: {
        decoded: 42,
        additionalValues: [
          { extensionType: -1, hex: "01 02" },
          { extensionType: 1, hex: "41 42 43" },
        ],
      },
    });
  });

  it("counts complete Avro blocks only and warns at a mismatched sync marker", async () => {
    const marker = Array<number>(16).fill(3);
    const header = [
      79,
      98,
      106,
      1,
      2,
      22,
      ...new TextEncoder().encode("avro.schema"),
      10,
      ...new TextEncoder().encode('"int"'),
      0,
      ...marker,
    ];
    const result = await executeTool<{ summary: string }>(
      avroViewer,
      bytes(
        ...header,
        2,
        2,
        42,
        ...marker,
        2,
        2,
        43,
        ...Array<number>(16).fill(1)
      )
    );
    expect(result).toMatchObject({
      success: true,
      data: { blocks: [{ objectCount: 1, dataPreview: "2a" }] },
    });
    if (result.success)
      expect(result.data.summary).toContain("Sync marker mismatch");
  });
});
