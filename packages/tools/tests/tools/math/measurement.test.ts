import { describe, expect, it } from "vitest";
import { getAllTools, executeTool } from "../../../src";
import { measurementSchema } from "../../../src/tools/math/measurement";

const tools = getAllTools().filter(
  ({ meta }) => meta.category === "math" && meta.subgroup === "Unit Converters"
);
async function convert(
  name: string,
  input: string,
  from?: string,
  to?: string,
  digits?: string
): Promise<ReturnType<typeof measurementSchema.parse>> {
  const tool = tools.find(
    ({ meta }) => meta.id === "math/" + name + "-converter"
  )!;
  const result = await executeTool(tool, { input }, { from, to, digits });
  if (!result.success) throw new Error(result.error.message);
  return measurementSchema.parse(result.data);
}

describe("unit conversion", () => {
  it("covers the entire converter family", () => {
    expect(tools.length).toBe(16);
  });
  for (const tool of tools) {
    const name = tool.meta.id.slice(5, -"-converter".length);
    it(
      name + " matches its example and rejects malformed quantities",
      async () => {
        for (const example of tool.meta.examples ?? []) {
          if (typeof example.input !== "string")
            throw new Error("Expected a numeric text example");
          expect((await convert(name, example.input)).output).toBe(
            example.output
          );
        }
        for (const invalid of [
          "",
          "   ",
          "12oops",
          "0x10",
          "1e",
          "Infinity",
          "1e309",
          "1e-309",
          "7".repeat(97),
        ]) {
          await expect(convert(name, invalid)).rejects.toThrow();
        }
      }
    );
    it(
      name +
        " keeps the selected result and the entire table in sync for each pair",
      async () => {
        const input = "27.125";
        const units = Object.keys((await convert(name, input)).conversions);
        for (const from of units) {
          const { conversions } = await convert(name, input, from, from);
          expect(Object.keys(conversions)).toEqual(units);
          if (name !== "currency") expect(conversions[from]).toBe(input);
          for (const to of units) {
            const { output, rounded } = await convert(name, input, from, to);
            expect(output.split("\n")[0]).toBe(conversions[to]);
            expect(Number.isFinite(Number(conversions[to]))).toBe(true);
            if (name === "currency") {
              expect(output).toContain("static approximate exchange rates");
              continue;
            }
            if (from === to) expect(rounded).not.toContain(to);
            const reverse = await convert(name, output, to, from);
            expect(Number(reverse.output)).toBeCloseTo(Number(input), 12);
          }
        }
      }
    );
  }
  it.each([
    ["data-size", "9007199254740993", "B", "KiB", "8796093022208.0009765625"],
    ["data-size", "1", "EiB", "B", "1152921504606846976"],
    ["data-size", "8", "bit", "B", "1"],
    ["data-size", "1", "MB", "KiB", "976.5625"],
    ["frequency", "60", "rpm", "Hz", "1"],
    ["frequency", "2.5", "MHz", "rpm", "150000000"],
    ["time-unit", "1", "ms", "ns", "1000000"],
    ["time-unit", "1", "mo", "d", "30"],
    ["time-unit", "1", "yr", "d", "365"],
    ["length", ".1", "m", "nm", "100000000"],
    ["length", "1", "nmi", "m", "1852"],
    ["length", " +2.54e-2 ", "m", "in", "1"],
    ["temperature", "-40", "C", "F", "-40"],
    ["temperature", "32", "F", "C", "0"],
    ["temperature", "-459.67", "F", "K", "0"],
    ["volume", "1", "gal", "L", "3.785411784"],
    ["volume", "1", "galUK", "L", "4.54609"],
    ["fuel-economy", "4", "L100km", "kmL", "25"],
    ["weight", "1", "t", "kg", "1000"],
  ])(
    "converts %s %s %s to %s exactly",
    async (name, input, from, to, expected) => {
      const result = await convert(name, input, from, to);
      expect(result.output).toBe(expected);
      expect(result.rounded).not.toContain(to);
    }
  );
  it("rounds converted values on request while keeping the original quantity intact", async () => {
    const input = "9007199254740993";
    const result = await convert("data-size", input, "B", "KiB", "6");
    expect(result.output).toBe("8796090000000");
    expect(result.rounded).toContain("KiB");
    expect(result.conversions.B).toBe(input);
    expect(result.rounded).not.toContain("B");
    expect((await convert("time-unit", "1", "s", "min", "4")).output).toBe(
      "0.01667"
    );
    expect((await convert("length", "42.195", "km", "mi", "6")).output).toBe(
      "26.2188"
    );
  });
  it("marks rounded results and rejects nonpositive fuel economy", async () => {
    const result = await convert("time-unit", "1", "s", "min");
    expect(result.output).toBe("0.016666666666666666667");
    expect(result.rounded).toContain("min");
    for (const invalid of ["0", "-0", "-2.5"]) {
      await expect(
        convert("fuel-economy", invalid, "mpg", "kmL")
      ).rejects.toThrow(/positive/);
    }
  });
});
