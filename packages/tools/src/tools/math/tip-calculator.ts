import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { Quantity } from "./decimal-input";

const inputSchema = z.object({
  amount: z.number().min(0).default(50).describe("Bill amount"),
  tipPercent: z.number().min(0).max(100).default(15).describe("Tip percentage"),
  split: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(1)
    .describe("Number of people to split"),
});

const outputSchema = z.object({
  output: z.string().describe("Tip calculation breakdown"),
});

function splitCents(
  amount: InstanceType<typeof Quantity>,
  count: number
): string {
  const cents = amount.times(100);
  const shares = cents.dividedToIntegerBy(count);
  const extra = cents.mod(count).toNumber();
  const lower = "$" + shares.div(100).toFixed(2);
  if (!extra) return lower + " per person";
  const higher = "$" + shares.plus(1).div(100).toFixed(2);
  return extra + " × " + higher + " and " + (count - extra) + " × " + lower;
}

export const tipCalculator = defineTool({
  meta: {
    id: "math/tip-calculator",
    name: "Tip Calculator",
    description:
      "Free online Tip Calculator — calculate tips and split bills instantly in your browser. No data is stored. Enter bill amount, tip percentage, and number of people to see per-person totals and tip breakdown.",
    category: "math",
    subgroup: "Number Tools",
    tier: ToolTier.CLIENT,
    keywords: ["tip", "calculator", "bill", "split", "restaurant"],
    examples: [
      {
        title: "Dinner Bill Split",
        description: "Calculate 18% tip on an $85 bill split 4 ways",
        input: { amount: 85, tipPercent: 18, split: 4 },
        output:
          "Bill Amount: $85.00\nTip (18%): $15.30\nTotal: $100.30\nSplit 4 ways: 2 × $25.08 and 2 × $25.07\nTip shares: 2 × $3.83 and 2 × $3.82",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const amount = new Quantity(input.amount).toDecimalPlaces(2);
    const tipPercent = input.tipPercent;
    const split = input.split;
    const tip = amount.times(tipPercent).div(100).toDecimalPlaces(2);
    const total = amount.plus(tip);
    const lines = [
      `Bill Amount: $${amount.toFixed(2)}`,
      `Tip (${tipPercent}%): $${tip.toFixed(2)}`,
      `Total: $${total.toFixed(2)}`,
    ];
    if (split > 1) {
      lines.push(`Split ${split} ways: ${splitCents(total, split)}`);
      lines.push(`Tip shares: ${splitCents(tip, split)}`);
    }
    return { output: lines.join("\n") };
  },
});
