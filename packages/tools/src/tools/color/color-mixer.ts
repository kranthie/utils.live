import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { linearChannel, parseColorInput, rgbToHex } from "./color-utils";

const inputSchema = z.object({
  input1: z.string().describe("First color"),
  input2: z.string().describe("Second color"),
});
const optionsSchema = z.object({
  ratio: z
    .number()
    .min(0)
    .max(1)
    .default(0.5)
    .describe("Mix ratio (0 = all color1, 1 = all color2)"),
  interpolation: z
    .enum(["srgb", "srgb-linear"])
    .default("srgb")
    .describe("Interpolation space"),
});
const outputSchema = z.object({
  original: z.string().describe("Input colors"),
  modified: z.string().describe("Mixed color result"),
});

export const colorMixer = defineTool({
  meta: {
    id: "color/color-mixer",
    name: "Color Mixer",
    description:
      "Free online color mixer — blend two colors together at any ratio to find the intermediate color instantly in your browser. No data is stored. Shows mixed color in hex and RGB formats.",
    category: "color",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    keywords: ["color", "mix", "blend", "combine", "interpolate", "ratio"],
    examples: [
      {
        title: "Mix Red and Blue",
        description: "Mix red and blue equally to get purple",
        input: { input1: "#FF0000", input2: "#0000FF" },
        output:
          "#FF0000 + #0000FF\nMixed (50%): #800080\nRGB: rgb(128, 0, 128)",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute: (input, options) => {
    const c1 = parseColorInput(input.input1);
    const c2 = parseColorInput(input.input2);
    const ratio = options?.ratio ?? 0.5;
    const linear = options?.interpolation === "srgb-linear";
    const mix = (a: number, b: number): number => {
      if (!linear) return Math.round(a * (1 - ratio) + b * ratio);
      const light = linearChannel(a) * (1 - ratio) + linearChannel(b) * ratio;
      return Math.round(
        255 *
          (light <= 0.0031308
            ? 12.92 * light
            : 1.055 * Math.pow(light, 1 / 2.4) - 0.055)
      );
    };
    const mixed = {
      r: mix(c1.r, c2.r),
      g: mix(c1.g, c2.g),
      b: mix(c1.b, c2.b),
    };
    return {
      original: `${rgbToHex(c1)} + ${rgbToHex(c2)}`,
      modified: `Mixed (${Number((ratio * 100).toFixed(4))}%${linear ? ", srgb-linear" : ""}): ${rgbToHex(mixed)}\nRGB: rgb(${mixed.r}, ${mixed.g}, ${mixed.b})`,
    };
  },
});
