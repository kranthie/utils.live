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

const units = ["deg", "rad", "grad", "turn", "arcmin", "arcsec"] as const;

const toDegrees: Factors = {
  deg: 1,
  rad: [
    180,
    "3.1415926535897932384626433832795028841971693993751058209749445923078164062862089986280348253421170679",
  ],
  grad: 0.9,
  turn: 360,
  arcmin: [1, 60],
  arcsec: [1, 3600],
};

const inputSchema = z.object({
  input: z.string().describe("Value to convert (e.g., '180')"),
});

const optionsSchema = z.object({
  digits: digitsSchema,
  from: z.enum(units).default("deg").describe("Source unit"),
  to: z.enum(units).default("rad").describe("Target unit"),
});

export const angleConverter = defineTool({
  meta: {
    id: "math/angle-converter",
    name: "Angle Converter",
    description:
      "Convert degrees, radians, gradians, turns, arcminutes and arcseconds. Copy the angle or export all units.",
    category: "math",
    subgroup: "Unit Converters",
    tier: ToolTier.CLIENT,
    keywords: ["angle", "convert", "degrees", "radians", "gradians", "turns"],
    examples: [
      {
        title: "Degrees to Radians",
        description: "Convert 180 degrees to radians",
        input: "180",
        output: "3.1415926535897932385",
      },
    ],
  },
  inputSchema,
  outputSchema: measurementSchema,
  optionsSchema,
  execute: (input, options) => {
    const from = options?.from ?? "deg";
    const to = options?.to ?? "rad";
    return measurement(
      input.input,
      units,
      from,
      to,
      scale(toDegrees),
      options?.digits
    );
  },
});
