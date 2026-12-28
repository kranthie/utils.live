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

const units = ["N", "kN", "lbf", "dyn", "kgf", "ozf"] as const;

const toNewtons: Factors = {
  N: 1,
  kN: 1000,
  lbf: "4.4482216152605",
  dyn: 0.00001,
  kgf: 9.80665,
  ozf: ["4.4482216152605", 16],
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("N").describe("Source unit"),
  to: z.enum(units).default("lbf").describe("Target unit"),
});

export const forceConverter = defineTool({
  meta: {
    id: "math/force-converter",
    name: "Force Converter",
    description:
      "Convert newtons, kilonewtons, dynes and units of force based on pounds, ounces or kilograms.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["force", "convert", "newtons", "pounds", "dynes", "kilonewtons"],
    examples: [
      {
        title: "Newtons to Pounds-force",
        description: "Convert 100 Newtons to pounds-force",
        input: "100",
        output: "22.480894309971048291",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "N";
    const to = options?.to ?? "lbf";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toNewtons),
      options?.digits
    );
  },
});
