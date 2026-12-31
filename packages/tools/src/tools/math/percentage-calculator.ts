import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { decimalList, displayDecimal } from "./decimal-input";

const inputSchema = z.object({
  input: z.string().describe("Input values (e.g., '25 of 200' or '50, 200')"),
});

const optionsSchema = z.object({
  mode: z
    .enum(["of", "is-what-percent", "increase", "decrease"])
    .default("of")
    .describe(
      "Calculation mode: 'of' = X% of Y, 'is-what-percent' = X is what % of Y, 'increase' = increase X by Y%, 'decrease' = decrease X by Y%"
    ),
});

const outputSchema = z.object({
  output: z.string().describe("Percentage calculation result"),
});

export const percentageCalculator = defineTool({
  meta: {
    id: "math/percentage-calculator",
    name: "Percentage Calculator",
    description:
      "Free online Percentage Calculator — calculate percentages instantly in your browser. No data is stored. Supports X% of Y, X is what % of Y, increase by %, and decrease by % calculations.",
    category: "math",
    subgroup: "Number Tools",
    tier: ToolTier.CLIENT,
    keywords: ["percentage", "percent", "calculate", "ratio", "proportion"],
    examples: [
      {
        title: "Calculate Percentage",
        description: "Calculate 15% of 250",
        input: "15 of 250",
        output: "15% of 250 = 37.5",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute: (input, options) => {
    const mode = options?.mode ?? "of";
    const text = input.input.trim().replace(/\s+of\s+/i, ",");
    const pieces = text.split(/\s*,\s*|\s+/);
    const percentIndex =
      mode === "of" ? 0 : mode === "is-what-percent" ? -1 : 1;
    if (pieces.length !== 2)
      throw new Error("Enter exactly two numbers, such as 15 of 250.");
    const values = decimalList(
      pieces
        .map((token, i) =>
          i === percentIndex ? token.replace(/%$/, "") : token
        )
        .join(",")
    );
    const a = values[0]!,
      b = values[1]!;
    let result: string;
    let desc: string;
    switch (mode) {
      case "of":
        result = displayDecimal(a.times(b).div(100));
        desc = `${a.toString()}% of ${b.toString()} = ${result}`;
        break;
      case "is-what-percent":
        if (b.isZero()) throw new Error("The whole cannot be zero.");
        result = displayDecimal(a.times(100).div(b));
        desc = `${a.toString()} is ${result}% of ${b.toString()}`;
        break;
      case "increase":
        result = displayDecimal(a.times(b.plus(100)).div(100));
        desc = `${a.toString()} increased by ${b.toString()}% = ${result}`;
        break;
      case "decrease":
        result = displayDecimal(a.times(b.negated().plus(100)).div(100));
        desc = `${a.toString()} decreased by ${b.toString()}% = ${result}`;
        break;
      default:
        throw new Error("Unknown mode");
    }
    return { output: desc };
  },
});
