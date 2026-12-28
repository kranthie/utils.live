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

const units = [
  "sqm",
  "sqkm",
  "sqft",
  "sqyd",
  "sqmi",
  "acre",
  "ha",
  "sqin",
  "sqcm",
] as const;

const toSqMeters: Factors = {
  sqm: 1,
  sqkm: 1e6,
  sqft: "0.09290304",
  sqyd: "0.83612736",
  sqmi: "2589988.110336",
  acre: "4046.8564224",
  ha: 10000,
  sqin: 0.00064516,
  sqcm: 0.0001,
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("sqm").describe("Source unit"),
  to: z.enum(units).default("sqft").describe("Target unit"),
});

export const areaConverter = defineTool({
  meta: {
    id: "math/area-converter",
    name: "Area Converter",
    description:
      "Convert square units, acres and hectares. Copy individual areas or download the full table.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: [
      "area",
      "convert",
      "square",
      "meters",
      "feet",
      "acres",
      "hectares",
    ],
    examples: [
      {
        title: "Square Meters to Square Feet",
        description: "Convert 100 square meters to square feet",
        input: "100",
        output: "1076.3910416709722308",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "sqm";
    const to = options?.to ?? "sqft";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toSqMeters),
      options?.digits
    );
  },
});
