import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { gcd } from "./integer-arithmetic";
import { decimalList } from "./decimal-input";

const inputSchema = z.object({
  input: z.string().describe("Ratio to simplify (e.g., '16:9' or '100, 50')"),
});

const outputSchema = z.object({
  output: z.string().describe("Simplified ratio"),
});

export const ratioCalculator = defineTool({
  meta: {
    id: "math/ratio-calculator",
    name: "Ratio Calculator",
    description:
      "Free online Ratio Calculator — simplify ratios to their simplest form instantly in your browser. No data is stored. Reduce any ratio using GCD-based simplification with support for decimals.",
    category: "math",
    subgroup: "Number Tools",
    tier: ToolTier.CLIENT,
    keywords: ["ratio", "simplify", "proportion", "reduce", "aspect"],
    examples: [
      {
        title: "Simplify Screen Ratio",
        description: "Simplify a 1920:1080 screen resolution ratio",
        input: "1920:1080",
        output: "16:9",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const values = decimalList(input.input.replaceAll(":", ","));
    if (values.length < 2) throw new Error("Provide at least two ratio terms.");
    const places = values.reduce(
      (max, n) => Math.max(max, n.decimalPlaces()),
      0
    );
    const integers = values.map((value) =>
      BigInt(value.toFixed(places).replace(".", ""))
    );
    const common = integers.reduce(gcd, 0n);
    if (common === 0n)
      throw new Error("At least one ratio term must be nonzero.");
    const simplified = integers.map((value) => value / common);
    return { output: simplified.join(":") };
  },
});
