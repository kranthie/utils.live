import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { parseCmyk, cmykToRgb } from "./color-utils";

const inputSchema = z.object({
  input: z
    .string()
    .describe("CMYK color (e.g., '0, 66, 80, 0' or 'cmyk(0%, 66%, 80%, 0%)')"),
});
const outputSchema = z.object({
  output: z.string().describe("RGB color value"),
});

export const cmykToRgbTool = defineTool({
  meta: {
    id: "color/cmyk-to-rgb",
    name: "CMYK to RGB",
    description:
      "Free online CMYK to RGB converter — convert CMYK print color values to RGB screen color values instantly in your browser. No data is stored.",
    category: "color",
    subgroup: "Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["cmyk", "rgb", "color", "convert", "print"],
    examples: [
      {
        title: "Convert Cyan CMYK",
        description: "Convert a pure cyan CMYK value to RGB",
        input: "cmyk(100%, 0%, 0%, 0%)",
        output: "rgb(0, 255, 255)",
      },
      {
        title: "Plain CMYK Values",
        description: "Convert comma-separated CMYK values",
        input: "0, 100, 100, 0",
        output: "rgb(255, 0, 0)",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const rgb = cmykToRgb(parseCmyk(input.input));
    return { output: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` };
  },
});
