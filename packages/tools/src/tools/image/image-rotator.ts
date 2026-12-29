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
  angle: z
    .number()
    .min(-360)
    .max(360)
    .default(90)
    .describe("Rotation angle in degrees"),
});
const outputSchema = z.object({
  output: z.string().describe("Rotated image as data URL"),
});

async function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): Promise<z.infer<typeof outputSchema>> {
  if (!input.input.trim()) throw new Error("Input cannot be empty");

  const dataUrl = ensureDataUrl(input.input);
  const angle = options?.angle ?? 90;

  if (!isCanvasAvailable()) {
    return { output: dataUrl };
  }

  const { image, width, height } = await loadImage(dataUrl);
  const radians = (angle * Math.PI) / 180;
  // A tiny nonzero sine at a half-turn otherwise adds a transparent row
  // and shifts the entire image by half a pixel.
  const cardinal = angle % 90 === 0;
  const x = cardinal ? Math.round(Math.cos(radians)) : Math.cos(radians);
  const y = cardinal ? Math.round(Math.sin(radians)) : Math.sin(radians);
  const newW = Math.ceil(width * Math.abs(x) + height * Math.abs(y));
  const newH = Math.ceil(width * Math.abs(y) + height * Math.abs(x));

  const canvas = createCanvas(newW, newH);
  const ctx = getContext(canvas);

  ctx.translate(newW / 2, newH / 2);
  ctx.transform(x, y, -y, x, 0, 0);
  ctx.drawImage(
    image as CanvasImageSource,
    -width / 2,
    -height / 2,
    width,
    height
  );

  const output = await canvasToDataUrl(canvas, "image/png");
  return { output };
}

export const imageRotator = defineTool({
  meta: {
    id: "image/image-rotator",
    name: "Image Rotator",
    description:
      "Free online image rotator — rotate images by any angle from −360 to 360 degrees instantly in your browser. No data is stored. Automatically adjusts canvas size to fit rotated content.",
    category: "image",
    subgroup: "Editing",
    tier: ToolTier.CLIENT,
    keywords: ["image", "rotate", "turn", "angle"],
    examples: [
      {
        title: "Rotate Image 90 Degrees",
        description: "Rotate an image 90 degrees clockwise",
        input: { input: samplePng },
        outputKind: "image",
        output: "A 64 × 96 PNG. The gold rectangle moves to the upper half.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
