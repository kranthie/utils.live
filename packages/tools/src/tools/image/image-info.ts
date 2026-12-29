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
  const data = input.input.trim();
  if (!data) throw new Error("Input cannot be empty");

  const lines: string[] = ["Image Info", "==========", ""];
  // A raw JPEG pasted into the text editor has no MIME header. Do not
  // report the PNG fallback used by canvas helpers as its real format.
  let dataUrl = data;
  if (!data.startsWith("data:")) {
    const body = data.replace(/[\t\r\n\f ]/g, "");
    const prefix = body.length >= 16 ? atob(body.slice(0, 16)) : "";
    const type = prefix.startsWith("\xff\xd8\xff")
      ? "jpeg"
      : prefix.startsWith("\x89PNG\r\n\x1a\n")
        ? "png"
        : prefix.startsWith("GIF87a") || prefix.startsWith("GIF89a")
          ? "gif"
          : prefix.startsWith("RIFF") && prefix.slice(8) === "WEBP"
            ? "webp"
            : prefix.startsWith("BM")
              ? "bmp"
              : null;
    if (!type)
      throw new Error(
        "Unrecognized image format. Use a complete image data URL or choose an image file."
      );
    dataUrl = "data:image/" + type + ";base64," + body;
  }

  // Detect format from data URL
  const dataUrlMatch = dataUrl.match(/^data:(image\/[^;,]+);base64,([\s\S]+)$/);
  if (dataUrlMatch) {
    const mimeType = dataUrlMatch[1]!;
    const base64Data = dataUrlMatch[2]!.replace(/[\t\r\n\f ]/g, "");
    if (
      !/^[A-Za-z0-9+/]+={0,2}$/.test(base64Data) ||
      base64Data.length % 4 === 1 ||
      (base64Data.endsWith("=") && base64Data.length % 4 !== 0)
    )
      throw new Error("Invalid Base64 image data");
    const sizeBytes = Math.floor(
      base64Data.replace(/={1,2}$/, "").length * 0.75
    );

    lines.push(`MIME type: ${mimeType}`);
    lines.push(`Format: ${mimeType.split("/")[1]!.toUpperCase()}`);
    lines.push(`Base64 length: ${base64Data.length} chars`);
    lines.push(`File size: ${formatSize(sizeBytes)}`);
    lines.push(`Data URL length: ${dataUrl.length} chars`);
  } else {
    lines.push("Format: Unknown");
    lines.push(`Input length: ${data.length} chars`);
  }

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
      // Image loading failed, skip dimensions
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
