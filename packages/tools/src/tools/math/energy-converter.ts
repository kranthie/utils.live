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

const units = ["J", "kJ", "cal", "kcal", "Wh", "kWh", "BTU", "eV"] as const;

const toJoules: Factors = {
  J: 1,
  kJ: 1000,
  cal: 4.184,
  kcal: 4184,
  Wh: 3600,
  kWh: 3.6e6,
  BTU: "1055.05585262",
  eV: "1.602176634e-19",
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("J").describe("Source unit"),
  to: z.enum(units).default("cal").describe("Target unit"),
});

export const energyConverter = defineTool({
  meta: {
    id: "math/energy-converter",
    name: "Energy Converter",
    description:
      "Compare joules, watt-hours, thermochemical calories, international table BTU and electronvolts.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["energy", "convert", "joules", "calories", "kwh", "btu"],
    examples: [
      {
        title: "Joules to Calories",
        description: "Convert 1000 joules to calories",
        input: "1000",
        output: "239.00573613766730402",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "J";
    const to = options?.to ?? "cal";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toJoules),
      options?.digits
    );
  },
});
