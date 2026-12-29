import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { sampleMetadataJpeg } from "./sample-images";
import { stripJpegMetadata, stripPngMetadata } from "./strip-image-metadata";

const inputSchema = z.object({
  input: z.string().describe("JPEG or PNG image as base64 or a data URL"),
});

const outputSchema = z.object({
  output: z.string().describe("Cleaned JPEG or PNG as a data URL"),
  removedSections: z.array(z.string()).describe("Metadata sections removed"),
  bytesRemoved: z.number().describe("Difference in file size in bytes"),
});

function execute({
  input,
}: z.infer<typeof inputSchema>): z.infer<typeof outputSchema> {
  const source = input.trim();
  if (!source) throw new Error("Input cannot be empty");
  const prefix =
    /^data:(?:image\/(?:jpeg|jpg|png)|application\/octet-stream)?;base64,/i;
  let binary: string;
  try {
    binary = atob(source.replace(prefix, ""));
  } catch {
    throw new Error("Provide a JPEG or PNG file, data URL, or valid base64.");
  }
  const original = Uint8Array.from(binary, (character) =>
    character.charCodeAt(0)
  );
  const isJpeg = original[0] === 0xff && original[1] === 0xd8;
  if (!isJpeg && original[0] !== 137)
    throw new Error("Unsupported image format. Choose a JPEG or PNG.");
  const { bytes, removed } = isJpeg
    ? stripJpegMetadata(original)
    : stripPngMetadata(original);
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 0x8000) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)));
  }
  return {
    output: `data:image/${isJpeg ? "jpeg" : "png"};base64,${btoa(parts.join(""))}`,
    removedSections: [...removed],
    bytesRemoved: original.length - bytes.length,
  };
}

export const exifRemover = defineTool({
  meta: {
    id: "image/exif-remover",
    name: "EXIF Remover",
    description:
      "Remove embedded metadata from JPEG and PNG files locally, including EXIF, text and ICC profiles. Image data stays compressed. Removing orientation and color profiles can change how the image displays.",
    category: "image",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    keywords: ["exif", "remove", "privacy", "metadata", "strip", "jpeg", "png"],
    ui: {
      outputRenderer: "image",
      allowFileUpload: true,
      acceptedFileTypes: ["image/jpeg", "image/png", ".jpg", ".jpeg", ".png"],
      // The tool executor limits the serialized input to 5 MiB, including base64 overhead.
      maxFileSize: Math.floor((5 * 1024 * 1024 - 128) / 4) * 3,
    },
    examples: [
      {
        title: "Strip JPEG Metadata",
        description:
          "Remove EXIF, XMP, Photoshop metadata, a between-scan comment and trailing data from a progressive JPEG.",
        input: sampleMetadataJpeg,
        outputKind: "image",
        output: "A cleaned JPEG with the original 17 × 9 pixels.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
