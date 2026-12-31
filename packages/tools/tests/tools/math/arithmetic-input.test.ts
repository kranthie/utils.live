import { describe, expect, it, vi } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  expressionEvaluator,
  scientificCalculator,
  numberFormatter,
  scientificNotation,
  fractionCalculator,
  ratioCalculator,
  gcdLcmCalculator,
  factorialCalculator,
  fibonacciGenerator,
  permutationCombination,
  romanNumeralConverter,
  bitwiseCalculator,
  randomNumberGenerator,
  percentageCalculator,
  percentageChange,
} from "../../../src/tools/math";

describe("expression evaluation", () => {
  it.each([
    ["-2^2", "-4"],
    ["(-2)^2", "4"],
    ["2^3^2", "512"],
    ["2^-3", "0.125"],
    ["2 - -3", "5"],
    ["1e-3 + .25", "0.251"],
    [".1 + .2", "0.3"],
    ["8 % 3 * 2", "4"],
    ["9007199254740993 + 2", "9007199254740995"],
  ])(
    "evaluates %s with signed powers and complete numbers",
    async (input, output) => {
      expect(await executeTool(expressionEvaluator, { input })).toMatchObject({
        data: { output },
      });
    }
  );
  it.each([
    "1 2",
    "1.2.3",
    "1e",
    "1e+",
    "1e 2",
    ".",
    "2(3)",
    "5%0",
    "0^-1",
    "(-1)^0.5",
    "1 +",
    "3 * (4 - 5",
    "2^10001",
    "(".repeat(150) + "1" + ")".repeat(150),
  ])("rejects malformed or unrepresentable %s", async (input) => {
    expect(await executeTool(expressionEvaluator, { input })).toMatchObject({
      success: false,
    });
  });
  it("evaluates the entire argument before applying a scientific function", async () => {
    expect(
      await executeTool(
        scientificCalculator,
        { input: "3^2 + 4^2" },
        { operation: "sqrt" }
      )
    ).toMatchObject({ data: { output: "sqrt(25) = 5" } });
    expect(
      await executeTool(
        scientificCalculator,
        { input: "30 + 60" },
        { operation: "sin", angleUnit: "deg" }
      )
    ).toMatchObject({ data: { output: "sin(90) = 1" } });
  });
  it.each([
    ["sqrt", "-1"],
    ["acos", "2"],
    ["log", "0"],
    ["ln", "-20"],
    ["tan", "270"],
    ["exp", "9999"],
    ["sin", "45deg"],
    ["reciprocal", "0"],
    ["factorial", "2.5"],
  ])("reports invalid %s input %s", async (operation, input) => {
    expect(
      await executeTool(
        scientificCalculator,
        { input },
        { operation, angleUnit: "deg" }
      )
    ).toMatchObject({ success: false });
  });
});

describe("numeric representations", () => {
  it.each([
    ["9007199254740993.125", "en-US", 3, "9,007,199,254,740,993.125"],
    ["-0.005", "de-DE", 2, "-0,01"],
    ["12345678901234567890.99", "en-GB", 0, "12,345,678,901,234,567,891"],
    ["1.23456789012345678901", "en-US", 20, "1.23456789012345678901"],
  ] as const)(
    "formats %s without dropping low digits",
    async (input, locale, decimals, output) => {
      expect(
        await executeTool(numberFormatter, { input }, { locale, decimals })
      ).toMatchObject({ data: { output } });
    }
  );
  it.each(["12 kg", "1,234", "123abc", "Infinity", "1.2.3", "0x12", "1e30000"])(
    "requires a complete decimal in %s",
    async (input) => {
      expect(await executeTool(numberFormatter, { input })).toMatchObject({
        success: false,
      });
      expect(await executeTool(scientificNotation, { input })).toMatchObject({
        success: false,
      });
    }
  );
  it("preserves significant places and does not expand unbounded exponents", async () => {
    expect(
      await executeTool(
        scientificNotation,
        { input: "9007199254740993" },
        { precision: 16 }
      )
    ).toMatchObject({ data: { output: "9.007199254740993e+15" } });
    expect(
      await executeTool(
        scientificNotation,
        { input: "10000000000000000000" },
        { mode: "to-standard" }
      )
    ).toMatchObject({ data: { output: "10000000000000000000" } });
    expect(
      await executeTool(scientificNotation, { input: "1e-400" })
    ).toMatchObject({ data: { output: "0." + "0".repeat(399) + "1" } });
    expect(
      await executeTool(scientificNotation, { input: "1e-9999999999" })
    ).toMatchObject({ success: false });
  });
  it("rejects invalid Roman forms outside both supported ranges", async () => {
    expect(
      await executeTool(romanNumeralConverter, { input: "MMMM" })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(
        romanNumeralConverter,
        { input: "42.5" },
        { mode: "to-roman" }
      )
    ).toMatchObject({ success: false });
  });
});

describe("integer and rational arithmetic", () => {
  it.each([
    ["1/2+1/3", "5/6 (0.8333333333333334)"],
    ["1/-2 × 3/4", "-3/8 (-0.375)"],
    ["-1/2 / -3/4", "2/3 (0.6666666666666666)"],
    ["2 ÷ 1/4", "8 (8)"],
    ["1/2- -1/2", "1 (1)"],
    ["9007199254740993/2 - 9007199254740992/2", "1/2 (0.5)"],
  ])("keeps the simplified fraction in %s exact", async (input, output) => {
    expect(await executeTool(fractionCalculator, { input })).toMatchObject({
      data: { output },
    });
  });
  it.each([
    "1/0 + 1",
    "1/2 ÷ 0/9",
    "1/2/3 + 1/2",
    "1/2x + 1/3",
    "1.5 + 1",
    "1/2 + 2/3 + 3/4",
  ])("rejects ambiguous fractions %s", async (input) => {
    expect(await executeTool(fractionCalculator, { input })).toMatchObject({
      success: false,
    });
  });
  it.each([
    ["1e-8:2e-8", "1:2"],
    ["1.05:0.35:0", "3:1:0"],
    ["-9007199254740993:3", "-3002399751580331:1"],
  ])("scales %s into integer terms", async (input, output) => {
    expect(await executeTool(ratioCalculator, { input })).toMatchObject({
      data: { output },
    });
  });
  it.each(["1::2", "0:0", "3m:6m", "Infinity:2"])(
    "rejects missing or invalid ratio terms in %s",
    async (input) => {
      expect(await executeTool(ratioCalculator, { input })).toMatchObject({
        success: false,
      });
    }
  );
  it("retains whole-number counts at the upper end of the ranges", async () => {
    expect(
      await executeTool(factorialCalculator, { input: "30" })
    ).toMatchObject({
      data: { output: "30! = 265252859812191058636308480000000" },
    });
    const fib = await executeTool<{ output: string }>(fibonacciGenerator, {
      count: 100,
    });
    if (!fib.success) throw new Error(fib.error.message);
    expect(fib.data.output.split(", ").at(-1)).toBe("218922995834555169026");
    const selection = await executeTool<{ output: string }>(
      permutationCombination,
      { input: "100, 50" }
    );
    if (!selection.success) throw new Error(selection.error.message);
    expect(selection.data.output).toContain(
      "C(100, 50) = 100891344545564193334812497256"
    );
  });
  it("does not silently truncate whole-number input", async () => {
    expect(await executeTool(fibonacciGenerator, { count: 2.5 })).toMatchObject(
      { success: false }
    );
    expect(
      await executeTool(factorialCalculator, { input: "4x" })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(factorialCalculator, { input: "4.75" })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(permutationCombination, { input: "5,2,8" })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(gcdLcmCalculator, { input: "5.5,2" })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(gcdLcmCalculator, { input: "0,0,4" })
    ).toMatchObject({ data: { output: "GCD(0, 0, 4) = 4\nLCM(0, 0, 4) = 0" } });
    expect(
      await executeTool(gcdLcmCalculator, { input: "100000000,100000001" })
    ).toMatchObject({
      data: {
        output:
          "GCD(100000000, 100000001) = 1\nLCM(100000000, 100000001) = 10000000100000000",
      },
    });
  });
  it("accepts 32-bit binary and hex values without decimal-prefix truncation", async () => {
    const result = await executeTool<{ output: string }>(bitwiseCalculator, {
      input: "0xFF, 0b1010",
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain("255 AND 10 = 10");
    for (const input of ["0xGG,1", "1.5,3", "1,2,3", "4294967296,1", "1,,2"]) {
      expect(await executeTool(bitwiseCalculator, { input })).toMatchObject({
        success: false,
      });
    }
    expect(
      await executeTool(
        bitwiseCalculator,
        { input: "1" },
        { operation: "LSHIFT", shiftAmount: 1.5 }
      )
    ).toMatchObject({ success: false });
  });
});

describe("percent base and sign", () => {
  it("keeps decimal increments exact and checks denominators", async () => {
    expect(
      await executeTool(
        percentageCalculator,
        { input: "0.1, 20%" },
        { mode: "increase" }
      )
    ).toMatchObject({ data: { output: "0.1 increased by 20% = 0.12" } });
    expect(
      await executeTool(
        percentageCalculator,
        { input: "3,0" },
        { mode: "is-what-percent" }
      )
    ).toMatchObject({ success: false });
    expect(
      await executeTool(percentageCalculator, { input: "15% OF 200" })
    ).toMatchObject({ data: { output: "15% of 200 = 30" } });
    expect(
      await executeTool(percentageCalculator, { input: "12,50,500" })
    ).toMatchObject({ success: false });
  });
  it("reports direction once and distinguishes no change", async () => {
    expect(await executeTool(percentageChange, { input: "8,6" })).toMatchObject(
      { data: { output: "25.00% decrease (from 8 to 6)" } }
    );
    expect(await executeTool(percentageChange, { input: "8,8" })).toMatchObject(
      { data: { output: "0.00% no change (from 8 to 8)" } }
    );
    expect(
      await executeTool(percentageChange, { input: "8,8C" })
    ).toMatchObject({ success: false });
  });
});

describe("random range boundaries", () => {
  it("rejects ranges wider than the draw before starting the retry loop", async () => {
    const draw = vi.spyOn(crypto, "getRandomValues").mockImplementation(() => {
      throw new Error("Unexpected random draw");
    });
    try {
      for (const input of [
        { min: 0, max: 2 ** 32 },
        { min: 1, max: 1e30 },
        { count: 1.5 },
      ]) {
        expect(await executeTool(randomNumberGenerator, input)).toMatchObject({
          success: false,
        });
      }
      expect(draw).not.toHaveBeenCalled();
    } finally {
      draw.mockRestore();
    }
  });
  it("supports the full span and narrow decimals without rounding out of bounds", async () => {
    expect(
      await executeTool(randomNumberGenerator, { min: 0, max: 2 ** 32 - 1 })
    ).toMatchObject({ success: true });
    expect(
      await executeTool(randomNumberGenerator, {
        min: 0.0000001,
        max: 0.0000001,
        integers: false,
      })
    ).toMatchObject({ data: { output: "1e-7" } });
  });
});
