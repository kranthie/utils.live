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
  "km",
  "m",
  "cm",
  "mm",
  "mi",
  "yd",
  "ft",
  "in",
  "nm",
  "um",
  "nmi",
] as const;

const toMeters: Factors = {
  km: 1000,
  m: 1,
  cm: 0.01,
  mm: 0.001,
  mi: 1609.344,
  yd: 0.9144,
  ft: 0.3048,
  in: 0.0254,
  nm: 1e-9,
  um: 0.000001,
  nmi: 1852,
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("km").describe("Source unit"),
  to: z.enum(units).default("mi").describe("Target unit"),
});

export const lengthConverter = defineTool({
  meta: {
    id: "math/length-converter",
    name: "Length Converter",
    description:
      "Convert metric and imperial distances, from nanometers (nm) and micrometers (µm) to miles and nautical miles (nmi).",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: [
      "length",
      "distance",
      "convert",
      "km",
      "miles",
      "feet",
      "meters",
      "inches",
    ],
    examples: [
      {
        title: "Kilometers to Miles",
        description: "Convert a marathon distance (42.195 km) to miles",
        input: "42.195",
        output: "26.218757456454306848",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "km";
    const to = options?.to ?? "mi";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toMeters),
      options?.digits
    );
  },
});
