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
  width: z
    .number()
    .int()
    .min(1)
    .max(8192)
    .default(100)
    .describe("Target width in pixels"),
  height: z
    .number()
    .int()
    .min(1)
    .max(8192)
    .default(100)
    .describe("Target height in pixels"),
  maintainAspectRatio: z
    .boolean()
    .default(true)
    .describe("Maintain aspect ratio"),
  fit: z
    .enum(["contain", "cover"])
    .default("contain")
    .describe("Fit when preserving proportions (cover crops the center)"),
});
const outputSchema = z.object({
  output: z.string().describe("Resized image as data URL"),
});

async function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): Promise<z.infer<typeof outputSchema>> {
  if (!input.input.trim()) throw new Error("Input cannot be empty");

  const dataUrl = ensureDataUrl(input.input);
  const targetW = options?.width ?? 100;
  const targetH = options?.height ?? 100;
  const keepAspect = options?.maintainAspectRatio ?? true;

  if (!isCanvasAvailable()) {
    return { output: dataUrl };
  }

  const { image, width: srcW, height: srcH } = await loadImage(dataUrl);

  const cover = keepAspect && options?.fit === "cover";
  const ratio = Math.min(targetW / srcW, targetH / srcH);
  const fit = keepAspect && !cover;
  const finalW = fit ? Math.max(1, Math.round(srcW * ratio)) : targetW;
  const finalH = fit ? Math.max(1, Math.round(srcH * ratio)) : targetH;
  const canvas = createCanvas(finalW, finalH);
  const ctx = getContext(canvas);

  if (cover) {
    const scale = Math.max(targetW / srcW, targetH / srcH);
    const cropW = targetW / scale;
    const cropH = targetH / scale;
    ctx.drawImage(
      image,
      (srcW - cropW) / 2,
      (srcH - cropH) / 2,
      cropW,
      cropH,
      0,
      0,
      finalW,
      finalH
    );
  } else {
    ctx.drawImage(image, 0, 0, finalW, finalH);
  }

  const output = await canvasToDataUrl(canvas, "image/png");
  return { output };
}

export const imageResizer = defineTool({
  meta: {
    id: "image/image-resizer",
    name: "Image Resizer",
    description:
      "Resize an image to fit within a frame, crop the center to fill it, or stretch to exact dimensions. Download the result as a PNG.",
    category: "image",
    subgroup: "Editing",
    tier: ToolTier.CLIENT,
    keywords: ["image", "resize", "scale", "dimensions"],
    examples: [
      {
        title: "Resize a Test Card",
        description: "Resize the 96 × 64 test card to 48 × 32.",
        input: samplePng,
        options: { width: 48, height: 32, maintainAspectRatio: true },
        outputKind: "image",
        output: "A 48 × 32 PNG of the test card.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
