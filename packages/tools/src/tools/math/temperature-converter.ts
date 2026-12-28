import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import {
  measurement,
  measurementSchema,
  digitsSchema,
  temperature,
} from "./measurement";

const units = ["C", "F", "K"] as const;

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("C").describe("Source unit"),
  to: z.enum(units).default("F").describe("Target unit"),
});

export const temperatureConverter = defineTool({
  meta: {
    id: "math/temperature-converter",
    name: "Temperature Converter",
    description:
      "Convert temperatures between Celsius, Fahrenheit and Kelvin. Enter negative readings or paste a value in scientific notation.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["temperature", "convert", "celsius", "fahrenheit", "kelvin"],
    examples: [
      {
        title: "Celsius to Fahrenheit",
        description:
          "Convert 100 degrees Celsius (boiling point) to Fahrenheit",
        input: "100",
        output: "212",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "C";
    const to = options?.to ?? "F";
    return measurement(
      input.input,
      units,
      from,
      to,
      temperature,
      options?.digits
    );
  },
});
