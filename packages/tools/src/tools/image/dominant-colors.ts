import { samplePng } from "./sample-images";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import {
  isCanvasAvailable,
  ensureDataUrl,
  loadImageToCanvas,
} from "./canvas-utils";

const inputSchema = z.object({
  input: z.string().describe("Image data as base64 or data URL"),
});
const optionsSchema = z.object({
  count: z
    .number()
    .int()
    .min(1)
    .max(20)
    .default(5)
    .describe("Number of dominant colors to extract"),
});
const outputSchema = z.object({
  output: z.string().describe("Dominant colors as text report"),
});

/**
 * Count the same 17 quantized levels per channel for every visible pixel.
 * A fixed stride can miss an entire color on a striped image. This histogram
 * fits in about 20 KiB regardless of image dimensions.
 */
function extractDominantColors(
  data: Uint8ClampedArray,
  count: number
): Array<{ r: number; g: number; b: number; percentage: number }> {
  const levels = 17;
  const histogram = new Uint32Array(levels ** 3);
  const occupied: number[] = [];
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    const r = Math.round(data[i]! / 16);
    const g = Math.round(data[i + 1]! / 16);
    const b = Math.round(data[i + 2]! / 16);
    const bucket = (r * levels + g) * levels + b;
    if (!histogram[bucket]) occupied.push(bucket);
    histogram[bucket] = histogram[bucket]! + 1;
    total++;
  }

  const channel = (value: number): number =>
    Math.min(255, (Math.floor(value) % levels) * 16);
  return occupied
    .sort((a, b) => histogram[b]! - histogram[a]!)
    .slice(0, count)
    .map((bucket) => ({
      r: channel(bucket / (levels * levels)),
      g: channel(bucket / levels),
      b: channel(bucket),
      percentage: (histogram[bucket]! / total) * 100,
    }));
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((c) => Math.min(255, Math.max(0, c)).toString(16).padStart(2, "0"))
      .join("")
  );
}

async function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): Promise<z.infer<typeof outputSchema>> {
  if (!input.input.trim()) throw new Error("Input cannot be empty");

  const dataUrl = ensureDataUrl(input.input);
  const count = options?.count ?? 5;

  if (!isCanvasAvailable()) {
    return { output: dataUrl };
  }

  const { ctx, width, height } = await loadImageToCanvas(dataUrl);
  const imageData = ctx.getImageData(0, 0, width, height);
  const colors = extractDominantColors(imageData.data, count);

  if (!colors.length)
    throw new Error(
      "No visible colors found. Select an image with opaque pixels."
    );
  const lines: string[] = [
    "Dominant Colors",
    "===============",
    "",
    `Image: ${width}x${height}px`,
    "",
  ];

  colors.forEach((c, i) => {
    const hex = rgbToHex(c.r, c.g, c.b);
    lines.push(
      `${i + 1}. ${hex}  RGB(${c.r}, ${c.g}, ${c.b})  ${c.percentage.toFixed(1)}%`
    );
  });

  return { output: lines.join("\n") };
}

export const dominantColors = defineTool({
  meta: {
    id: "image/dominant-colors",
    name: "Dominant Colors",
    description:
      "Free online dominant color extractor — analyze images and extract the most frequent colors instantly in your browser. No data is stored. Returns HEX values with percentage weights.",
    category: "image",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    keywords: ["color", "dominant", "palette", "extract", "image"],
    examples: [
      {
        title: "Extract Palette",
        description:
          "List the colors and their relative coverage in the test card.",
        input: samplePng,
        output:
          "Dominant Colors\n===============\n\nImage: 96x64px\n\n1. #80c0b0  RGB(128, 192, 176)  50.0%\n2. #204060  RGB(32, 64, 96)  37.5%\n3. #e0b050  RGB(224, 176, 80)  12.5%",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
