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

const units = ["kmh", "mph", "ms", "kn", "fts", "mach"] as const;

const toMs: Factors = {
  kmh: [5, 18],
  mph: 0.44704,
  ms: 1,
  kn: [1852, 3600],
  fts: 0.3048,
  mach: 343,
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("kmh").describe("Source unit"),
  to: z.enum(units).default("mph").describe("Target unit"),
});

export const speedConverter = defineTool({
  meta: {
    id: "math/speed-converter",
    name: "Speed Converter",
    description:
      "Compare speed in km/h, mph, m/s, ft/s, knots and Mach. The Mach scale here assumes a fixed speed of sound of 343 m/s.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["speed", "velocity", "convert", "kmh", "mph", "knots"],
    examples: [
      {
        title: "km/h to mph",
        description: "Convert 100 km/h to miles per hour",
        input: "100",
        output: "62.137119223733396962",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "kmh";
    const to = options?.to ?? "mph";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toMs),
      options?.digits
    );
  },
});
