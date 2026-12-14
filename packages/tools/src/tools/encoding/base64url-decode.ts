import { base64ToBytes } from "../../core/base64-bytes";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { EXEC_FAILED } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("URL-safe Base64 encoded string to decode"),
});

const outputSchema = z.object({
  output: z.string().describe("Decoded text string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  try {
    const value = input.input.replace(/-/g, "+").replace(/_/g, "/");
    return { output: new TextDecoder().decode(base64ToBytes(value)) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid Base64URL format";
    throw createToolError({
      code: EXEC_FAILED,
      message: `Base64URL decoding failed: ${msg}`,
    });
  }
}

export const base64urlDecode = defineTool({
  meta: {
    id: "encoding/base64url-decode",
    name: "Base64URL Decode",
    description:
      "Decode Base64URL as UTF-8 text or download the original binary bytes. Paste an encoded value or open a .b64 file.",
    category: "encoding",
    subgroup: "Base Encoding",
    tier: ToolTier.CLIENT,
    keywords: ["base64url", "base64", "url-safe", "decode", "rfc4648"],
    examples: [
      {
        title: "Decode Base64URL",
        description: "Decode a URL-safe Base64 string back to text",
        input: "SGVsbG8sIFdvcmxkIQ",
        output: "Hello, World!",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
