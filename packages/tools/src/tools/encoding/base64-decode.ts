import { base64ToBytes } from "../../core/base64-bytes";
export { base64ToBytes } from "../../core/base64-bytes";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { BASE64_DECODE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  /** Base64 encoded string to decode */
  input: z.string().describe("Base64 encoded string to decode"),
});

const outputSchema = z.object({
  /** Decoded text string */
  output: z.string().describe("Decoded text string"),
});

const optionsSchema = z.object({
  /** Input uses URL-safe Base64 encoding */
  urlSafe: z
    .boolean()
    .default(false)
    .describe("Input uses URL-safe Base64 encoding (-_ instead of +/)"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Decodes a Base64 string to text.
 * Works in both browser and Node.js environments.
 */
function execute(input: Input, options?: Options): Output {
  const urlSafe = options?.urlSafe ?? false;

  try {
    const value = urlSafe
      ? input.input.replace(/-/g, "+").replace(/_/g, "/")
      : input.input;
    return { output: new TextDecoder().decode(base64ToBytes(value)) };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Invalid Base64 format";
    throw createToolError({
      code: BASE64_DECODE_ERROR,
      message: `Base64 decoding failed: ${errorMessage}`,
    });
  }
}

/**
 * Base64 Decode tool.
 * Decodes Base64 encoded strings back to text.
 */
export const base64Decode = defineTool({
  meta: {
    id: "encoding/base64-decode",
    name: "Base64 Decode",
    description:
      "Decode Base64 as UTF-8 text or download the original binary bytes. Paste an encoded value or open a .b64 file.",
    category: "encoding",
    subgroup: "Base64",
    tier: ToolTier.CLIENT,
    keywords: [
      "base64",
      "decode",
      "decoding",
      "binary",
      "text",
      "base64 decode online",
      "base64 decoder",
      "decode base64 string",
      "base64 to text",
    ],
    examples: [
      {
        title: "Simple Text",
        description: "Decode a Base64 string back to plain text",
        input: "SGVsbG8sIFdvcmxkIQ==",
        output: "Hello, World!",
      },
      {
        title: "JSON Payload",
        description: "Decode a Base64-encoded JSON payload",
        input: "eyJ1c2VyIjoiYWRtaW4iLCJyb2xlIjoiZWRpdG9yIn0=",
        output: '{"user":"admin","role":"editor"}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
