import { bytesToBase64 } from "../../core/base64-bytes";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { EXEC_FAILED } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("Text string to encode to URL-safe Base64"),
});

const outputSchema = z.object({
  output: z.string().describe("URL-safe Base64 encoded string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  try {
    return {
      output: bytesToBase64(new TextEncoder().encode(input.input), true),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to encode";
    throw createToolError({
      code: EXEC_FAILED,
      message: `Base64URL encoding failed: ${msg}`,
    });
  }
}

export const base64urlEncode = defineTool({
  meta: {
    id: "encoding/base64url-encode",
    name: "Base64URL Encode",
    description:
      "Encode UTF-8 text or the original bytes of a local file as Base64URL. Copy the result or download a .b64 file.",
    category: "encoding",
    subgroup: "Base Encoding",
    tier: ToolTier.CLIENT,
    keywords: ["base64url", "base64", "url-safe", "encode", "rfc4648"],
    examples: [
      {
        title: "Encode for URL",
        description:
          "Encode text to URL-safe Base64 (no padding, safe characters)",
        input: "Hello, World!",
        output: "SGVsbG8sIFdvcmxkIQ",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
