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

const units = ["Hz", "kHz", "MHz", "GHz", "THz", "rpm"] as const;

const toHz: Factors = {
  Hz: 1,
  kHz: 1e3,
  MHz: 1e6,
  GHz: 1e9,
  THz: 1e12,
  rpm: [1, 60],
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("Hz").describe("Source unit"),
  to: z.enum(units).default("kHz").describe("Target unit"),
});

export const frequencyConverter = defineTool({
  meta: {
    id: "math/frequency-converter",
    name: "Frequency Converter",
    description:
      "Convert frequency from hertz to terahertz or calculate revolutions per minute. One hertz equals 60 rpm for one cycle per revolution.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["frequency", "convert", "hertz", "khz", "mhz", "ghz"],
    examples: [
      {
        title: "Hertz to Kilohertz",
        description: "Convert 44100 Hz (audio sample rate) to kilohertz",
        input: "44100",
        output: "44.1",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "Hz";
    const to = options?.to ?? "kHz";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toHz),
      options?.digits
    );
  },
});
