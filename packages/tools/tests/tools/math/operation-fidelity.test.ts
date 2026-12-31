import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { expressionEvaluator } from "../../../src/tools/math/expression-evaluator";
import { scientificCalculator } from "../../../src/tools/math/scientific-calculator";
import { matrixCalculator } from "../../../src/tools/math/matrix-calculator";
import { gcdLcmCalculator } from "../../../src/tools/math/gcd-lcm-calculator";

describe("Calculations with different scales", () => {
  it.each([
    ["1e200 + 1 - 1e200", "1"],
    ["1e308 + 1e-308 - 1e308", "1e-308"],
    ["(1e200 + 2) - (1e200 - 1)", "3"],
  ])("keeps small terms through cancellation in %s", async (input, output) => {
    expect(await executeTool(expressionEvaluator, { input })).toMatchObject({
      success: true,
      data: { output },
    });
  });

  it.each([
    ["abs", "-9007199254740993", "9007199254740993"],
    ["ceil", "-9007199254740993.2", "-9007199254740993"],
    ["floor", "9007199254740993.9", "9007199254740993"],
    ["round", "-1.5", "-1"],
    ["round", "9007199254740992.5", "9007199254740993"],
    ["cbrt", "-27", "-3"],
    ["sqrt", "8.1000000000000018000000000000001e+31", "9000000000000001"],
  ])(
    "keeps the decimal argument and the result for %s(%s)",
    async (operation, input, result) => {
      expect(
        await executeTool(scientificCalculator, { input }, { operation })
      ).toMatchObject({
        success: true,
        data: { output: operation + "(" + input + ") = " + result },
      });
    }
  );

  it("retains small entries between very different products", async () => {
    const input = "1e308,1e-308,-1e308 | 1e308;1e-308;1e308";
    expect(
      await executeTool(matrixCalculator, { input }, { operation: "multiply" })
    ).toMatchObject({
      success: true,
      data: { output: "1e-616" },
    });
  });

  it("avoids rounding a nonzero integer determinant to zero", async () => {
    const n = 10n ** 80n;
    const input = [n, n - 1n].join(",") + ";" + [n + 1n, n].join(",");
    expect(
      await executeTool(
        matrixCalculator,
        { input },
        { operation: "determinant" }
      )
    ).toMatchObject({
      success: true,
      data: { output: "1" },
    });
  });

  it("keeps the full common multiple when its factors fit individually", async () => {
    const input = "9007199254740991, 9007199254740990";
    expect(await executeTool(gcdLcmCalculator, { input })).toMatchObject({
      success: true,
      data: {
        gcdValue: "1",
        lcmValue: String(9007199254740991n * 9007199254740990n),
        count: 2,
      },
    });
  });
});
