import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  statisticsCalculator,
  standardDeviation,
  quadraticSolver,
  matrixCalculator,
  discountCalculator,
  markupCalculator,
  tipCalculator,
  vatCalculator,
  loanCalculator,
  compoundInterest,
} from "../../../src/tools/math";

describe("decimal statistics", () => {
  it("preserves different observations above the binary integer limit", async () => {
    const input = "9007199254740992,9007199254740993";
    expect(await executeTool(statisticsCalculator, { input })).toMatchObject({
      data: {
        output:
          "Count: 2\nSum: 18014398509481985\nMean: 9007199254740992.5\nMedian: 9007199254740992.5\nMode: No mode (all values unique)\nMin: 9007199254740992\nMax: 9007199254740993\nRange: 1",
      },
    });
    expect(await executeTool(standardDeviation, { input })).toMatchObject({
      data: {
        output:
          "Type: population\nMean: 9007199254740992.5\nVariance: 0.25\nStandard Deviation: 0.5",
      },
    });
  });
  it("keeps small terms during cancellation and equates decimal spellings", async () => {
    const result = await executeTool<{ output: string }>(statisticsCalculator, {
      input: "1e200,1,-1e200,1.0",
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain(
      "Sum: 2\nMean: 0.5\nMedian: 1\nMode: 1"
    );
  });
  it("keeps decimal population and sample calculations distinct", async () => {
    const input = "0.1,0.2,0.3";
    expect(
      await executeTool(standardDeviation, { input }, { type: "sample" })
    ).toMatchObject({
      data: {
        output:
          "Type: sample\nMean: 0.2\nVariance: 0.01\nStandard Deviation: 0.1",
      },
    });
    expect(
      await executeTool(standardDeviation, { input: "1e250,1e250" })
    ).toMatchObject({
      data: {
        output:
          "Type: population\nMean: 1e+250\nVariance: 0\nStandard Deviation: 0",
      },
    });
  });
  it.each(["1,,2", "1, ,3", "1,2,", "0xFF,1", "1 2 Infinity", "3 1e400"])(
    "rejects missing or malformed observations in %s",
    async (input) => {
      expect(await executeTool(statisticsCalculator, { input })).toMatchObject({
        success: false,
      });
      expect(await executeTool(standardDeviation, { input })).toMatchObject({
        success: false,
      });
    }
  );
});

describe("equations and matrices", () => {
  it("keeps a small root when the other root is many orders of magnitude larger", async () => {
    const result = await executeTool<{ output: string }>(quadraticSolver, {
      input: "1, 1e20, 1",
    });
    if (!result.success) throw new Error(result.error.message);
    const numbers = result.data.output
      .split("\n")
      .slice(-2)
      .map((line) => Number(line.split(" = ")[1]));
    expect(numbers[0]).toBe(-1e-20);
    expect(numbers[1]).toBe(-1e20);
  });
  it.each([
    ["0.1, 0.2, 0.1", "One repeated root:\nx = -1"],
    ["-1,0,-1", "Two complex roots:\nx₁ = 0 + 1i\nx₂ = 0 - 1i"],
    ["1e200,-5e200,6e200", "Two real roots:\nx₁ = 3\nx₂ = 2"],
    ["1,0,0", "One repeated root:\nx = 0"],
  ])("handles the discriminant of %s", async (input, output) => {
    const result = await executeTool<{ output: string }>(quadraticSolver, {
      input,
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain(output);
  });
  it.each(["1,2,3,4", "1,2,,3", "1,2,Infinity"])(
    "requires exactly three finite coefficients in %s",
    async (input) => {
      expect(await executeTool(quadraticSolver, { input })).toMatchObject({
        success: false,
      });
    }
  );
  it.each([
    ["1,2\n3,4", "transpose", "1\t3\n2\t4"],
    ["0,2;3,4", "determinant", "-6"],
    ["1,2,3;4,5,6;7,8,9", "determinant", "0"],
    ["0.1,0.2|1;1", "multiply", "0.3"],
    ["9007199254740993,1 | 1;1", "multiply", "9007199254740994"],
  ])(
    "computes %s with exact decimal inputs",
    async (input, operation, output) => {
      expect(
        await executeTool(matrixCalculator, { input }, { operation })
      ).toMatchObject({ data: { output } });
    }
  );
  it("handles a larger diagonal determinant without expanding all minors", async () => {
    const input = Array.from({ length: 14 }, (_, i) =>
      Array.from({ length: 14 }, (_, j) => (i === j ? 2 : 0)).join(",")
    ).join(";");
    expect(
      await executeTool(
        matrixCalculator,
        { input },
        { operation: "determinant" }
      )
    ).toMatchObject({ data: { output: "16384" } });
  });
  it.each([
    ["1,2;;3,4", "transpose"],
    ["1,2|3,4", "transpose"],
    ["1,,2;3,4", "determinant"],
    ["1,2|1,2|3,4", "add"],
    ["1 |", "subtract"],
    [" | 2", "multiply"],
    ["1,Infinity", "scalar"],
  ])(
    "rejects empty cells or ignored matrices in %s",
    async (input, operation) => {
      expect(
        await executeTool(matrixCalculator, { input }, { operation })
      ).toMatchObject({ success: false });
    }
  );
});

describe("rounding displayed amounts", () => {
  it("distributes leftover cents so the displayed shares add to the total", async () => {
    expect(
      await executeTool(tipCalculator, { amount: 10, tipPercent: 0, split: 3 })
    ).toMatchObject({
      data: {
        output:
          "Bill Amount: $10.00\nTip (0%): $0.00\nTotal: $10.00\nSplit 3 ways: 1 × $3.34 and 2 × $3.33\nTip shares: $0.00 per person",
      },
    });
    expect(await executeTool(tipCalculator, { split: 1.5 })).toMatchObject({
      success: false,
    });
  });
  it("uses the rounded discount when subtracting from the original amount", async () => {
    expect(
      await executeTool(discountCalculator, {
        originalPrice: 0.15,
        discountPercent: 50,
      })
    ).toMatchObject({
      data: {
        output:
          "Original Price: $0.15\nDiscount: 50% (-$0.08)\nFinal Price: $0.07\nYou Save: $0.08",
      },
    });
  });
  it("uses the rounded line amounts for addition and removal", async () => {
    expect(
      await executeTool(vatCalculator, {
        amount: 0.15,
        vatRate: 50,
        mode: "add",
      })
    ).toMatchObject({
      data: {
        output: "Net Amount: $0.15\nVAT (50%): $0.08\nGross Amount: $0.23",
      },
    });
    expect(
      await executeTool(vatCalculator, {
        amount: 0.23,
        vatRate: 50,
        mode: "remove",
      })
    ).toMatchObject({
      data: {
        output: "Gross Amount: $0.23\nVAT (50%): $0.08\nNet Amount: $0.15",
      },
    });
  });
  it("describes a zero denominator without returning NaN", async () => {
    const result = await executeTool<{ output: string }>(markupCalculator, {
      cost: 0,
      markupPercent: 50,
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain(
      "Profit Margin: undefined (zero selling price)"
    );
  });
  it("handles tiny rates and requires whole monthly payments", async () => {
    const result = await executeTool<{ output: string }>(loanCalculator, {
      principal: 1200,
      annualRate: 1e-14,
      years: 1,
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain(
      "Monthly Payment: $100.00\nTotal Payment: $1200.00\nTotal Interest: $0.00"
    );
    expect(await executeTool(loanCalculator, { years: 1.1 })).toMatchObject({
      success: false,
    });
    expect(await executeTool(loanCalculator, { years: 1.5 })).toMatchObject({
      success: true,
    });
  });
  it("rounds a half cent consistently at the end of the calculation", async () => {
    const result = await executeTool<{ output: string }>(compoundInterest, {
      principal: 0.15,
      rate: 50,
      years: 1,
      compounding: "annually",
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain(
      "Final Amount: $0.23\nTotal Interest: $0.08"
    );
  });
});
