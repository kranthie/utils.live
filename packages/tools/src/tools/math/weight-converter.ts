import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import {
  measurement,
  measurementSchema,
  digitsSchema,
  scale,
  type Factors,
} from "./measurement";

const units = ["kg", "g", "mg", "lb", "oz", "ton", "st", "ug", "t"] as const;

const toGrams: Factors = {
  kg: 1000,
  g: 1,
  mg: 0.001,
  lb: "453.59237",
  oz: ["453.59237", 16],
  ton: "907184.74",
  st: "6350.29318",
  ug: 0.000001,
  t: 1000000,
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("kg").describe("Source unit"),
  to: z.enum(units).default("lb").describe("Target unit"),
});

export const weightConverter = defineTool({
  meta: {
    id: "math/weight-converter",
    name: "Weight Converter",
    description:
      "Convert weights from micrograms to metric tons. Compare pounds, ounces, stones and US short tons side by side.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["weight", "mass", "convert", "kg", "lbs", "oz", "grams"],
    examples: [
      {
        title: "Kilograms to Pounds",
        description: "Convert 75 kg to pounds",
        input: "75",
        output: "165.34669663865818554",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "kg";
    const to = options?.to ?? "lb";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toGrams),
      options?.digits
    );
  },
});
