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
  "B",
  "KB",
  "MB",
  "GB",
  "TB",
  "PB",
  "KiB",
  "MiB",
  "GiB",
  "TiB",
  "bit",
  "kbit",
  "Mbit",
  "Gbit",
  "Tbit",
  "PiB",
  "EiB",
  "EB",
] as const;

const toBytes: Factors = {
  B: 1,
  KB: 1000,
  MB: 1e6,
  GB: 1e9,
  TB: 1e12,
  PB: 1e15,
  KiB: 1024,
  MiB: 1048576,
  GiB: 1073741824,
  TiB: 1099511627776,
  bit: [1, 8],
  kbit: 125,
  Mbit: 125000,
  Gbit: 125000000,
  Tbit: 125000000000,
  PiB: "1125899906842624",
  EiB: "1152921504606846976",
  EB: "1000000000000000000",
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '100')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("MB").describe("Source unit"),
  to: z.enum(units).default("GB").describe("Target unit"),
});

export const dataSizeConverter = defineTool({
  meta: {
    id: "math/data-size-converter",
    name: "Data Size Converter",
    description:
      "Compare bits, bytes and decimal and binary storage units. One KB is 1,000 bytes and one KiB is 1,024 bytes.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["data", "size", "bytes", "kilobytes", "megabytes", "gigabytes"],
    examples: [
      {
        title: "Megabytes to Gigabytes",
        description: "Convert 500 megabytes to gigabytes",
        input: "500",
        output: "0.5",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "MB";
    const to = options?.to ?? "GB";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toBytes),
      options?.digits
    );
  },
});
