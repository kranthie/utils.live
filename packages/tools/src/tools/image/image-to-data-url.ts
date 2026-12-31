import { readImageData } from "./image-data";
import { samplePngBase64, samplePng } from "./sample-images";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Base64 encoded image data or existing data URL"),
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
      "image/bmp",
      "image/x-icon",
    ])
    .default("auto")
    .describe("MIME type for bare Base64 (auto detects the image format)"),
});

const outputSchema = z.object({
  output: z.string().describe("Complete data URL for the image"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function execute(input: Input, options?: Options): Output {
  return { output: readImageData(input.input, options?.mimeType).dataUrl };
}

export const imageToDataUrl = defineTool({
  meta: {
    id: "image/image-to-data-url",
    name: "Image to Data URL",
    description:
      "Free online image to data URL converter — convert images to data URI strings for inline embedding in HTML and CSS instantly in your browser. No data is stored. Outputs ready-to-use data:image/... URIs.",
    category: "image",
    subgroup: "Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["image", "data-url", "base64", "embed"],
    examples: [
      {
        title: "Create Data URL from Base64",
        description:
          "Wrap a base64 string in a complete data URL with MIME type",
        input: { input: samplePngBase64 },
        output: samplePng,
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
