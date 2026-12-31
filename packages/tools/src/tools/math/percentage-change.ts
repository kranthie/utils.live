import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { decimalList } from "./decimal-input";

const inputSchema = z.object({
  input: z
    .string()
    .describe("Two numbers: old and new value (e.g., '100, 150')"),
});

const outputSchema = z.object({
  output: z.string().describe("Percentage change result"),
});

export const percentageChange = defineTool({
  meta: {
    id: "math/percentage-change",
    name: "Percentage Change",
    description:
      "Free online Percentage Change Calculator — calculate percentage increase or decrease between two numbers instantly in your browser. No data is stored. Shows direction (increase/decrease) and exact percentage change.",
    category: "math",
    subgroup: "Number Tools",
    tier: ToolTier.CLIENT,
    keywords: ["percentage", "change", "increase", "decrease", "difference"],
    examples: [
      {
        title: "Revenue Growth",
        description: "Calculate percentage change from 80000 to 95000",
        input: "80000, 95000",
        output: "18.75% increase (from 80000 to 95000)",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const values = decimalList(input.input);
    if (values.length !== 2)
      throw new Error(
        "Enter exactly two numbers, the original and the new value."
      );
    const oldVal = values[0]!;
    const newVal = values[1]!;
    if (oldVal.isZero()) throw new Error("Old value cannot be zero");
    const change = newVal.minus(oldVal).times(100).div(oldVal.abs());
    const direction = change.isZero()
      ? "no change"
      : change.isPositive()
        ? "increase"
        : "decrease";
    return {
      output: `${change.abs().toFixed(2)}% ${direction} (from ${oldVal.toString()} to ${newVal.toString()})`,
    };
  },
});
