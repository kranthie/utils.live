import { rasterSource } from "./svg-viewport";
import { bytesToBase64 } from "../../core/base64-bytes";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import {
  isCanvasAvailable,
  loadImage,
  createCanvas,
  getContext,
  canvasToDataUrl,
} from "../image/canvas-utils";

const inputSchema = z.object({ input: z.string().describe("SVG source code") });
const optionsSchema = z.object({
  scale: z
    .number()
    .min(0.1)
    .max(10)
    .default(1)
    .describe("Scale factor for output"),
});
const outputSchema = z.object({
  output: z.string().describe("PNG image as data URL"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

async function execute(input: Input, options?: Options): Promise<Output> {
  const { svg, width, height } = rasterSource(input.input, options?.scale);
  if (!isCanvasAvailable()) {
    // Graceful fallback for SSR / Node.js environment
    return {
      output: [
        "SVG to PNG conversion requires the browser Canvas API.",
        "This tool runs in the browser (CLIENT tier).",
        "",
        `Input SVG: ${input.input.trim().length} characters`,
      ].join("\n"),
    };
  }

  const svgDataUrl =
    "data:image/svg+xml;base64," + bytesToBase64(new TextEncoder().encode(svg));
  const { image } = await loadImage(svgDataUrl);
  const canvas = createCanvas(width, height);
  const ctx = getContext(canvas);
  ctx.drawImage(image, 0, 0, width, height);
  if ("close" in image) image.close();

  const output = await canvasToDataUrl(canvas, "image/png");
  return { output };
}

export const svgToPngConverter = defineTool({
  meta: {
    id: "svg/svg-to-png",
    name: "SVG to PNG",
    description:
      "Free online SVG to PNG converter — rasterize SVG vector graphics to PNG format with transparency support instantly in your browser. No data is stored. Supports custom scale factor for high-DPI output.",
    category: "svg",
    subgroup: "SVG Operations",
    tier: ToolTier.CLIENT,
    keywords: [
      "svg",
      "png",
      "convert",
      "rasterize",
      "image",
      "raster",
      "bitmap",
      "transparent",
      "export",
      "download",
      "retina",
    ],
    examples: [
      {
        title: "Rasterize red circle to PNG",
        description: "Rasterize a simple SVG circle to PNG format",
        input:
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="#E74C3C"/></svg>',
        outputKind: "image",
        output:
          "A 100 × 100 PNG with transparent corners around the red circle.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
