import { readImageData } from "./image-data";
import { samplePng, samplePngBase64 } from "./sample-images";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Image as data URL (data:image/...;base64,...)"),
});

const outputSchema = z.object({
  output: z
    .string()
    .describe("Base64 encoded string (without data URL prefix)"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  return { output: readImageData(input.input).base64 };
}

export const imageToBase64 = defineTool({
  meta: {
    id: "image/image-to-base64",
    name: "Image to Base64",
    description:
      "Free online image to base64 encoder — convert images to base64-encoded strings for embedding in HTML, CSS, or JSON instantly in your browser. No data is stored. Supports all common image formats.",
    category: "image",
    subgroup: "Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["image", "base64", "convert", "encode"],
    examples: [
      {
        title: "Extract Base64 from Data URL",
        description: "Extract the base64 string from an image data URL",
        input: { input: samplePng },
        output: samplePngBase64,
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
