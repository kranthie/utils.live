import { bytesToBase64 } from "../../core/base64-bytes";
export { bytesToBase64 } from "../../core/base64-bytes";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { EXEC_FAILED } from "../../core/error-codes";

const inputSchema = z.object({
  /** Text string to encode to Base64 */
  input: z.string().describe("Text string to encode to Base64"),
});

const outputSchema = z.object({
  /** Base64 encoded string */
  output: z.string().describe("Base64 encoded string"),
});

const optionsSchema = z.object({
  /** Use URL-safe Base64 encoding */
  urlSafe: z
    .boolean()
    .default(false)
    .describe("Use URL-safe Base64 encoding (replace +/ with -_)"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Encodes a string to Base64.
 * Works in both browser and Node.js environments.
 */
function execute(input: Input, options?: Options): Output {
  const urlSafe = options?.urlSafe ?? false;

  try {
    return {
      output: bytesToBase64(new TextEncoder().encode(input.input), urlSafe),
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Failed to encode to Base64";
    throw createToolError({
      code: EXEC_FAILED,
      message: `Base64 encoding failed: ${errorMessage}`,
    });
  }
}

/**
 * Base64 Encode tool.
 * Encodes text to Base64 format with optional URL-safe encoding.
 */
export const base64Encode = defineTool({
  meta: {
    id: "encoding/base64-encode",
    name: "Base64 Encode",
    description:
      "Encode UTF-8 text or the original bytes of a local file as Base64. Copy the result or download a .b64 file.",
    category: "encoding",
    subgroup: "Base64",
    tier: ToolTier.CLIENT,
    keywords: [
      "base64",
      "encode",
      "encoding",
      "binary",
      "text",
      "base64 encode online",
      "base64 encoder",
      "text to base64",
    ],
    examples: [
      {
        title: "Simple Text",
        description: "Encode a greeting to Base64",
        input: "Hello, World!",
        output: "SGVsbG8sIFdvcmxkIQ==",
      },
      {
        title: "JSON Payload",
        description: "Encode a JSON string for transport in a URL or header",
        input: '{"user":"admin","role":"editor"}',
        output: "eyJ1c2VyIjoiYWRtaW4iLCJyb2xlIjoiZWRpdG9yIn0=",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
