import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { evaluateExpression } from "./math-expression";
import { displayDecimal, Quantity } from "./decimal-input";

const inputSchema = z.object({
  input: z.string().describe("Value or expression"),
});

const optionsSchema = z.object({
  operation: z
    .enum([
      "sin",
      "cos",
      "tan",
      "asin",
      "acos",
      "atan",
      "sinh",
      "cosh",
      "tanh",
      "log",
      "log2",
      "log10",
      "ln",
      "sqrt",
      "cbrt",
      "abs",
      "ceil",
      "floor",
      "round",
      "exp",
      "pow2",
      "pow10",
      "factorial",
      "reciprocal",
    ])
    .default("sqrt")
    .describe("Mathematical operation"),
  angleUnit: z
    .enum(["rad", "deg"])
    .default("rad")
    .describe("Angle unit for trig functions"),
});

const outputSchema = z.object({
  output: z.string().describe("Calculation result"),
});

function factorial(n: number): bigint {
  if (!Number.isInteger(n) || n < 0 || n > 170)
    throw new Error("Use a whole number from 0 to 170 for factorial.");
  let result = 1n;
  for (let i = 2n; i <= n; i++) result *= i;
  return result;
}

export const scientificCalculator = defineTool({
  meta: {
    id: "math/scientific-calculator",
    name: "Scientific Calculator",
    description:
      "Free online Scientific Calculator — perform advanced math operations instantly in your browser. No data is stored. Supports trigonometric, logarithmic, exponential, and other scientific functions in radians or degrees.",
    category: "math",
    subgroup: "Math Operations",
    tier: ToolTier.CLIENT,
    keywords: ["scientific", "calculator", "sin", "cos", "log", "sqrt", "trig"],
    examples: [
      {
        title: "Square Root",
        description: "Calculate the square root of 144",
        input: "144",
        output: "sqrt(144) = 12",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute: (input, options) => {
    const argument = evaluateExpression(input.input);
    const op = options?.operation ?? "sqrt";
    // Rounding and absolute value operate directly on decimal digits. A
    // binary conversion here changes even the displayed argument above 2^53.
    if (op === "abs" || op === "floor" || op === "ceil" || op === "round") {
      const rounded =
        op === "round"
          ? argument.toDecimalPlaces(0, Quantity.ROUND_HALF_CEIL)
          : argument[op]();
      return {
        output: `${op}(${argument.toString()}) = ${rounded.toString()}`,
      };
    }
    if (op === "sqrt" || op === "cbrt") {
      if (op === "sqrt" && argument.isNegative() && !argument.isZero())
        throw new Error("Use a non-negative value for a real square root.");
      return {
        output: `${op}(${argument.toString()}) = ${displayDecimal(argument[op]())}`,
      };
    }
    const value = argument.toNumber();
    if (!Number.isFinite(value) || (value === 0 && !argument.isZero()))
      throw new Error("The input is outside the supported range.");
    const unit = options?.angleUnit ?? "rad";

    const toRad = (v: number): number =>
      unit === "deg" ? (v * Math.PI) / 180 : v;
    const fromRad = (v: number): number =>
      unit === "deg" ? (v * 180) / Math.PI : v;

    if (op === "factorial") {
      if (!argument.isInteger())
        throw new Error("Factorial requires a whole number.");
      return { output: "factorial(" + value + ") = " + factorial(value) };
    }
    if (op === "reciprocal") {
      if (argument.isZero()) throw new Error("Cannot take reciprocal of zero.");
      return {
        output:
          "reciprocal(" +
          argument.toString() +
          ") = " +
          displayDecimal(argument.pow(-1)),
      };
    }
    if (
      (op === "log" || op === "log10" || op === "log2" || op === "ln") &&
      value <= 0
    )
      throw new Error("Use a positive value for a real logarithm.");
    if ((op === "asin" || op === "acos") && argument.abs().gt(1))
      throw new Error(
        "Use a value between −1 and 1 for inverse sine or cosine."
      );
    if (
      op === "tan" &&
      (unit === "deg"
        ? argument.abs().mod(180).eq(90)
        : Math.abs(value % Math.PI) === Math.PI / 2)
    )
      throw new Error("Tangent is undefined at this angle.");
    let result: number;
    switch (op) {
      case "sin":
        result = Math.sin(toRad(value));
        break;
      case "cos":
        result = Math.cos(toRad(value));
        break;
      case "tan":
        result = Math.tan(toRad(value));
        break;
      case "asin":
        result = fromRad(Math.asin(value));
        break;
      case "acos":
        result = fromRad(Math.acos(value));
        break;
      case "atan":
        result = fromRad(Math.atan(value));
        break;
      case "sinh":
        result = Math.sinh(value);
        break;
      case "cosh":
        result = Math.cosh(value);
        break;
      case "tanh":
        result = Math.tanh(value);
        break;
      case "log":
      case "log10":
        result = Math.log10(value);
        break;
      case "log2":
        result = Math.log2(value);
        break;
      case "ln":
        result = Math.log(value);
        break;
      case "exp":
        result = Math.exp(value);
        break;
      case "pow2":
        result = Math.pow(2, value);
        break;
      case "pow10":
        result = Math.pow(10, value);
        break;
      default:
        throw new Error(`Unknown operation: ${op as string}`);
    }
    if (!Number.isFinite(result))
      throw new Error(
        "The operation has no finite real result in the supported range."
      );
    return { output: `${op}(${displayDecimal(argument)}) = ${result}` };
  },
});
