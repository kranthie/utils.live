import { samplePng } from "./sample-images";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import {
  isCanvasAvailable,
  ensureDataUrl,
  loadImage,
  createCanvas,
  getContext,
  canvasToDataUrl,
} from "./canvas-utils";

const inputSchema = z.object({
  input: z.string().describe("Image data as base64 or data URL"),
});
const optionsSchema = z.object({
  rows: z
    .number()
    .int()
    .min(1)
    .max(20)
    .default(2)
    .describe("Number of rows to split into"),
  cols: z
    .number()
    .int()
    .min(1)
    .max(20)
    .default(2)
    .describe("Number of columns to split into"),
});
const outputSchema = z.object({
  output: z.string().describe("Split tile data URLs separated by newlines"),
});

async function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): Promise<z.infer<typeof outputSchema>> {
  if (!input.input.trim()) throw new Error("Input cannot be empty");

  const dataUrl = ensureDataUrl(input.input);
  const rows = options?.rows ?? 2;
  const cols = options?.cols ?? 2;

  if (!isCanvasAvailable()) {
    return { output: dataUrl };
  }

  const { image, width, height } = await loadImage(dataUrl);

  if (cols > width || rows > height) {
    throw new Error(
      "Reduce the rows or columns so each tile has at least one pixel."
    );
  }
  const tiles: string[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Adjacent tiles share a boundary even on an uneven grid.
      const sx = Math.floor((col * width) / cols);
      const sy = Math.floor((row * height) / rows);
      const tileW = Math.floor(((col + 1) * width) / cols) - sx;
      const tileH = Math.floor(((row + 1) * height) / rows) - sy;
      const canvas = createCanvas(tileW, tileH);
      const ctx = getContext(canvas);
      ctx.drawImage(
        image as CanvasImageSource,
        sx,
        sy,
        tileW,
        tileH,
        0,
        0,
        tileW,
        tileH
      );
      const tileUrl = await canvasToDataUrl(canvas, "image/png");
      tiles.push(tileUrl);
    }
  }

  // Return all tiles separated by newlines
  return { output: tiles.join("\n") };
}

export const imageSplitter = defineTool({
  meta: {
    id: "image/image-splitter",
    name: "Image Splitter",
    description:
      "Free online image splitter — divide an image into rows and columns without losing edge pixels. Download individual PNG tiles or a ZIP archive, all in your browser.",
    category: "image",
    subgroup: "Editing",
    tier: ToolTier.CLIENT,
    keywords: ["image", "split", "grid", "divide", "slice"],
    examples: [
      {
        title: "Split Image into 2x2 Grid",
        description: "Split an image into 4 equal tiles in a 2x2 grid",
        input: { input: samplePng },
        outputKind: "image",
        output: "Four 48 × 32 PNG tiles in row order.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
