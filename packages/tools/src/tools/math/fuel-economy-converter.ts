import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import {
  measurement,
  measurementSchema,
  digitsSchema,
  fuelEconomy,
} from "./measurement";

const units = ["mpg", "L100km", "kmL", "mpgUK"] as const;

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '30')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("mpg").describe("Source unit"),
  to: z.enum(units).default("L100km").describe("Target unit"),
});

export const fuelEconomyConverter = defineTool({
  meta: {
    id: "math/fuel-economy-converter",
    name: "Fuel Economy Converter",
    description:
      "Convert fuel consumption in liters per 100 km to km per liter or miles per gallon. Choose US or Imperial gallons.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["fuel", "economy", "mpg", "l100km", "convert", "mileage"],
    examples: [
      {
        title: "MPG to L/100km",
        description: "Convert 30 miles per gallon to liters per 100 km",
        input: "30",
        output: "7.8404861111111111111",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "mpg";
    const to = options?.to ?? "L100km";
    return measurement(
      input.input,
      units,
      from,
      to,
      fuelEconomy,
      options?.digits
    );
  },
});
