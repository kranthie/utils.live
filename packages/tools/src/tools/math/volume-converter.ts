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
  "L",
  "mL",
  "gal",
  "qt",
  "pt",
  "cup",
  "floz",
  "tbsp",
  "tsp",
  "m3",
  "cm3",
  "galUK",
] as const;

const toLiters: Factors = {
  L: 1,
  mL: 0.001,
  gal: "3.785411784",
  qt: ["3.785411784", 4],
  pt: ["3.785411784", 8],
  cup: ["3.785411784", 16],
  floz: ["3.785411784", 128],
  tbsp: ["3.785411784", 256],
  tsp: ["3.785411784", 768],
  m3: 1000,
  cm3: 0.001,
  galUK: "4.54609",
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("L").describe("Source unit"),
  to: z.enum(units).default("gal").describe("Target unit"),
});

export const volumeConverter = defineTool({
  meta: {
    id: "math/volume-converter",
    name: "Volume Converter",
    description:
      "Convert liters, cubic meters and US liquid measures. Compare US gallons and Imperial gallons directly.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["volume", "convert", "liters", "gallons", "cups", "ml"],
    examples: [
      {
        title: "Liters to Gallons",
        description: "Convert 20 liters to US gallons",
        input: "20",
        output: "5.2834410471629683076",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "L";
    const to = options?.to ?? "gal";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toLiters),
      options?.digits
    );
  },
});
