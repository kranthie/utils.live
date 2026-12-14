import { describe, expect, it } from "vitest";
import yaml from "js-yaml";
import {
  openapiJsonToYaml,
  openapiYamlToJson,
} from "../../../src/tools/api/openapi-serialization";

describe("OpenAPI document serialization", () => {
  it("converts multiline fields, aliases, merged defaults and status keys", () => {
    const source = `openapi: 3.1.0
info:
  title: Demo
  version: "001"
  description: |
    First line.
    Second line.
servers:
  - url: https://example.test
paths:
  /demo:
    get:
      responses:
        200: &response {description: OK, x-id: 9007199254740993}
        default:
          <<: *response
          description: Failed
x-tags: [v1, v2]
x-date: 2026-12-14`;
    const output = openapiYamlToJson(source);
    expect(output.match(/9007199254740993/g)).toHaveLength(2);
    expect(JSON.parse(output) as unknown).toMatchObject({
      info: {
        title: "Demo",
        version: "001",
        description: "First line.\nSecond line.\n",
      },
      servers: [{ url: "https://example.test" }],
      paths: {
        "/demo": { get: { responses: { default: { description: "Failed" } } } },
      },
      "x-tags": ["v1", "v2"],
      "x-date": "2026-12-14",
    });
  });

  it("retains ambiguous strings, empty collections and arbitrary JSON keys in a second YAML parser", () => {
    const input =
      '{"true":"001","__proto__":{"constructor":"null"},"<<":"literal","paths":{},"servers":[],"x":["yes","on","2026-12-14","a: b # c","one\\ntwo"],"responses":{"200":{"description":"OK"}}}';
    const result = openapiJsonToYaml(input);
    expect(yaml.load(result)).toEqual(JSON.parse(input));
    expect(JSON.parse(openapiYamlToJson(result))).toEqual(JSON.parse(input));
  });

  it("quotes tabs and escapes non-printable characters and YAML 1.1 line breaks in keys and values", () => {
    const values = [
      "a\tb",
      "a\u007fb",
      "a\u0080b",
      "a\u0085b",
      "a\u009fb",
      "a\u2028b",
      "a\u2029b",
      "a\ufffeb",
      "a\uffffb",
    ];
    const input = Object.fromEntries(values.map((value) => [value, value]));
    const output = openapiJsonToYaml(JSON.stringify(input));
    expect(output).not.toMatch(/[\u007f-\u009f\u2028\u2029\ufffe\uffff]/u);
    expect(output).toContain('"a\\tb": "a\\tb"');
    expect(yaml.load(output)).toEqual(input);
    expect(JSON.parse(openapiYamlToJson(output)) as unknown).toEqual(input);
  });

  it("copies exact JSON numeric tokens through both conversions", () => {
    const values = [
      "900719925474099312345678",
      "-0",
      "0.12345678901234567890123",
      "1e+400",
      "4e-400",
    ];
    const source = '{"values":[' + values.join(",") + "]}";
    const back = openapiYamlToJson(openapiJsonToYaml(source));
    expect(back.replace(/\s/g, "")).toBe(source);
    expect(openapiYamlToJson("a: [+.25, -000.50, 01.e+40, 0xff, 0o10]")).toBe(
      '{\n  "a": [\n    0.25,\n    -0.50,\n    1e+40,\n    255,\n    8\n  ]\n}'
    );
  });

  it.each([
    ["a: [1", /line 1, column/],
    ["a: 1\na: 2", /unique|duplicate/i],
    ["---\na: 1\n---\na: 2", /single document|multiple documents/i],
    ["? [a, b]\n: value", /keys must be strings/i],
    ["ref: *missing", /alias/i],
    ["a: &loop [*loop]", /cyclic/i],
    ["x: .nan", /no JSON representation/],
    ["x: !!binary 'QQ=='", /tag/i],
    ["%YAML 1.1\n---\nx: yes", /YAML 1.2/],
    ["# only a comment", /Enter a YAML or JSON/],
  ])("rejects unrepresentable YAML %s", (source, message) => {
    expect(() => openapiYamlToJson(source)).toThrow(message);
  });

  it("limits the expanded result before returning a download", () => {
    const alias = "x".repeat(150_000);
    const source =
      "text: &text " +
      alias +
      "\nvalues: [" +
      Array(120).fill("*text").join(",") +
      "]";
    expect(() => openapiYamlToJson(source)).toThrow(/output limit/);
  });

  it("reports duplicate JSON keys instead of dropping a value", () => {
    expect(() => openapiJsonToYaml('{"a":{"foo":1,"f\\u006fo":2}}')).toThrow(
      /Duplicate JSON key/
    );
  });
});
