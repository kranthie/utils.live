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

const units = ["W", "kW", "MW", "hp", "PS", "BTUh", "ftlbs"] as const;

const toWatts: Factors = {
  W: 1,
  kW: 1000,
  MW: 1e6,
  hp: "745.69987158227022000",
  PS: "735.49875",
  BTUh: ["1055.05585262", 3600],
  ftlbs: "1.35581794833140040",
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("W").describe("Source unit"),
  to: z.enum(units).default("hp").describe("Target unit"),
});

export const powerConverter = defineTool({
  meta: {
    id: "math/power-converter",
    name: "Power Converter",
    description:
      "Convert watts, BTU per hour and foot-pounds per second. Compare mechanical horsepower (hp) and metric horsepower (PS).",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["power", "convert", "watts", "horsepower", "kilowatts"],
    examples: [
      {
        title: "Watts to Horsepower",
        description: "Convert 746 watts to horsepower",
        input: "746",
        output: "1.000402478837890839",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "W";
    const to = options?.to ?? "hp";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toWatts),
      options?.digits
    );
  },
});
