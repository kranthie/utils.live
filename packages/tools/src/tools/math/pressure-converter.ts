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
  "Pa",
  "kPa",
  "MPa",
  "bar",
  "atm",
  "psi",
  "torr",
  "mmHg",
] as const;

const toPascal: Factors = {
  Pa: 1,
  kPa: 1000,
  MPa: 1e6,
  bar: 100000,
  atm: 101325,
  psi: ["4.4482216152605", "0.00064516"],
  torr: [101325, 760],
  mmHg: "133.322387415",
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("psi").describe("Source unit"),
  to: z.enum(units).default("bar").describe("Target unit"),
});

export const pressureConverter = defineTool({
  meta: {
    id: "math/pressure-converter",
    name: "Pressure Converter",
    description:
      "Convert pressure between pascals, bar, atmospheres, psi, torr and millimeters of mercury.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["pressure", "convert", "psi", "bar", "atm", "pascal"],
    examples: [
      {
        title: "PSI to Bar",
        description: "Convert 14.7 PSI (atmospheric pressure) to bar",
        input: "14.7",
        output: "1.0135293220957491165",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "psi";
    const to = options?.to ?? "bar";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toPascal),
      options?.digits
    );
  },
});
