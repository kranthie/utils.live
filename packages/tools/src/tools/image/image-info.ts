import { readImageData } from "./image-data";
import { samplePng } from "./sample-images";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { isCanvasAvailable, loadImage } from "./canvas-utils";

const inputSchema = z.object({
  input: z.string().describe("Image data as base64 or data URL"),
});
const outputSchema = z.object({
  output: z.string().describe("Image information"),
});

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function execute(
  input: z.infer<typeof inputSchema>
): Promise<z.infer<typeof outputSchema>> {
  const { mimeType, base64, byteLength, dataUrl } = readImageData(input.input);
  const lines = [
    "Image Info",
    "==========",
    "",
    "MIME type: " + mimeType,
    "Format: " + mimeType.slice(6).toUpperCase(),
    "Base64 length: " + base64.length + " chars",
    "File size: " +
      formatSize(byteLength) +
      (byteLength >= 1024 ? " (" + byteLength + " bytes)" : ""),
    "Data URL length: " + dataUrl.length + " chars",
  ];

  // Try to get dimensions from Canvas API
  if (isCanvasAvailable()) {
    try {
      const { width, height, image } = await loadImage(dataUrl);
      if ("close" in image) image.close();
      lines.push("");
      lines.push(`Width: ${width}px`);
      lines.push(`Height: ${height}px`);
      lines.push(`Aspect ratio: ${(width / height).toFixed(4)}`);
      lines.push(`Total pixels: ${(width * height).toLocaleString()}`);
    } catch {
      throw new Error(
        "Could not decode image pixels. Check that the file is complete and supported in this browser."
      );
    }
  }

  return { output: lines.join("\n") };
}

export const imageInfo = defineTool({
  meta: {
    id: "image/image-info",
    name: "Image Info",
    description:
      "Free online image info viewer — display dimensions, file size, format and aspect ratio of images instantly in your browser. No data is stored. Analyzes PNG, JPEG, GIF, WebP, and SVG files.",
    category: "image",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    keywords: ["image", "info", "metadata", "size", "format"],
    examples: [
      {
        title: "Inspect Image",
        description: "Get dimensions, format, and file size of an image",
        input: samplePng,
        output:
          "Image Info\n==========\n\nMIME type: image/png\nFormat: PNG\nBase64 length: 276 chars\nFile size: 206 B\nData URL length: 298 chars\n\nWidth: 96px\nHeight: 64px\nAspect ratio: 1.5000\nTotal pixels: 6,144",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
