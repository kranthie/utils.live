import { readImageData } from "./image-data";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Base64 encoded image data"),
});

const optionsSchema = z.object({
  mimeType: z
    .enum([
      "auto",
      "image/png",
      "image/jpeg",
      "image/gif",
      "image/webp",
      "image/svg+xml",
    ])
    .default("auto")
    .describe("MIME type for bare Base64 (auto detects the image format)"),
});

const outputSchema = z.object({
  output: z.string().describe("Image as data URL"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function execute(input: Input, options?: Options): Output {
  return { output: readImageData(input.input, options?.mimeType).dataUrl };
}

export const base64ToImage = defineTool({
  meta: {
    id: "image/base64-to-image",
    name: "Base64 to Image",
    description:
      "Free online base64 to image converter — decode base64-encoded image data back to viewable images instantly in your browser. No data is stored. Supports PNG, JPEG, GIF, WebP, and SVG formats.",
    category: "image",
    subgroup: "Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["base64", "image", "convert", "decode", "data-url"],
    examples: [
      {
        title: "Decode Base64 PNG",
        description: "Convert base64 string to a displayable image data URL",
        input:
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        output:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      },
    ],
    ui: {
      outputRenderer: "image",
    },
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
