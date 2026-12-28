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
  "ms",
  "s",
  "min",
  "h",
  "d",
  "wk",
  "mo",
  "yr",
  "ns",
  "us",
] as const;

const toSeconds: Factors = {
  ms: 0.001,
  s: 1,
  min: 60,
  h: 3600,
  d: 86400,
  wk: 604800,
  mo: 2592000,
  yr: 31536000,
  ns: 1e-9,
  us: 1e-6,
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("s").describe("Source unit"),
  to: z.enum(units).default("min").describe("Target unit"),
});

export const timeUnitConverter = defineTool({
  meta: {
    id: "math/time-unit-converter",
    name: "Time Unit Converter",
    description:
      "Convert durations from nanoseconds to years. Calculations use fixed 30-day months and 365-day years.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["time", "convert", "seconds", "minutes", "hours", "days"],
    examples: [
      {
        title: "Seconds to Minutes",
        description: "Convert 3600 seconds to minutes",
        input: "3600",
        output: "60",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "s";
    const to = options?.to ?? "min";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toSeconds),
      options?.digits
    );
  },
});
