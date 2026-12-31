import { describe, it, expect } from "vitest";
import yaml from "js-yaml";
import { executeTool } from "../../../src/core/executor";
import { tomlToJson, tomlToYaml, tomlValidator } from "../../../src/tools/toml";

describe("TOML scalar exports", () => {
  it("keeps signed 64-bit integers intact in both formats", async () => {
    const input =
      "[events]\ncount = 4\nids = [9223372036854775807, -9223372036854775808]";
    const expected = {
      events: {
        count: 4,
        ids: ["9223372036854775807", "-9223372036854775808"],
      },
    };
    const json = await executeTool<{ output: string }>(tomlToJson, { input });
    const converted = await executeTool<{ output: string }>(tomlToYaml, {
      input,
    });
    if (!json.success) throw new Error(json.error.message);
    if (!converted.success) throw new Error(converted.error.message);
    expect(JSON.parse(json.data.output)).toEqual(expected);
    expect(yaml.load(converted.data.output)).toEqual(expected);
  });

  it("distinguishes non-finite numbers from JSON null", async () => {
    expect(
      await executeTool(
        tomlToJson,
        { input: "up = inf\ndown = -inf\nmissing = nan" },
        { indent: 0 }
      )
    ).toMatchObject({
      data: { output: '{"up":"inf","down":"-inf","missing":"nan"}' },
    });
  });

  it.each([
    ["2026-01-05", "2026-01-05"],
    ["03:04:05", "03:04:05.000"],
    ["2026-01-05T03:04:05", "2026-01-05T03:04:05.000"],
    ["2026-01-05T03:04:05-08:00", "2026-01-05T11:04:05.000Z"],
  ])("preserves TOML temporal meaning for %s", async (source, expected) => {
    const result = await executeTool<{ output: string }>(tomlToYaml, {
      input: "start = " + source,
    });
    if (!result.success) throw new Error(result.error.message);
    expect(yaml.load(result.data.output)).toEqual({ start: expected });
  });

  it("returns one-based editor coordinates matching the TOML diagnostic", async () => {
    const result = await executeTool(tomlValidator, { input: "x = 1\nx = 2" });
    expect(result).toMatchObject({
      data: { valid: false, line: 2, column: 6 },
    });
    const example = tomlValidator.meta.examples![1]!;
    const source = await executeTool(tomlValidator, { input: example.input });
    expect(source).toMatchObject({
      data: JSON.parse(example.output) as Record<string, unknown>,
    });
  });
});
