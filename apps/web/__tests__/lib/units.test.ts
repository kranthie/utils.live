import { expect, it } from "vitest";
import { getAllTools, executeTool } from "@utils-live/tools";
import { toJSONSchema } from "zod";
import { getUnits, isConversion, unitGroups } from "@/lib/tools/units";

it("keeps unit labels, defaults and presets in sync with every available converter", async () => {
  const tools = getAllTools().filter(
    ({ meta }) =>
      meta.category === "math" && meta.subgroup === "Unit Converters"
  );
  expect(tools.map(({ meta }) => meta.id).sort()).toEqual(
    Object.keys(unitGroups).sort()
  );
  for (const tool of tools) {
    const schema: Record<string, unknown> = toJSONSchema(tool.optionsSchema!);
    const group = getUnits(tool.meta.id, schema, {});
    if (!group) throw new Error("Missing units for " + tool.meta.id);
    expect(group.pairs).toHaveLength(3);
    expect(group.choices.map((x) => x.value).sort()).toEqual(
      Object.keys(unitGroups[tool.meta.id]!.units).sort()
    );
    const first = await executeTool(tool, { input: "1" });
    if (!first.success || !isConversion(first.data))
      throw new Error("Unexpected conversion for " + tool.meta.id);
    expect(group.choices.map((x) => x.value).sort()).toEqual(
      Object.keys(first.data.conversions).sort()
    );
    expect(first.data.output.split("\n")[0]).toBe(
      first.data.conversions[group.to.value]
    );
    expect(Number(first.data.conversions[group.from.value])).toBe(1);
    for (const { label, symbol } of group.choices) {
      expect(label).not.toMatch(/[",\r\n]/);
      expect(symbol).not.toMatch(/[",\r\n]/);
    }
  }
});

it("keeps results out of the table until the quantity and the table are available", () => {
  expect(isConversion({ output: "3" })).toBe(false);
  expect(
    isConversion({ output: "3", conversions: { C: 3 }, rounded: [] })
  ).toBe(false);
  expect(
    isConversion({ output: "3", conversions: { C: "3" }, rounded: [] })
  ).toBe(true);
});
