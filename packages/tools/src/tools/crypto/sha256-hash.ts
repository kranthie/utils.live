import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to hash with SHA-256"),
});

const outputSchema = z.object({
  output: z.string().describe("SHA-256 hash hex string"),
});

export const sha256Hash = defineTool({
  meta: {
    id: "crypto/sha256-hash",
    name: "SHA-256 Hash",
    description:
      "Generate a 64-character SHA-256 hex digest from UTF-8 text. Compare examples with and without a final newline. Your text stays in this browser.",
    category: "crypto",
    subgroup: "Hash Generators",
    tier: ToolTier.CLIENT,
    keywords: [
      "sha256",
      "sha-256",
      "hash",
      "digest",
      "crypto",
      "sha2",
      "sha256 generator online",
      "sha256 calculator",
      "sha256 hash tool",
      "sha-256 hash generator",
    ],
    icon: "Hash",
    examples: [
      {
        title: "Hash Text",
        description: "Generate the SHA-256 digest of a simple string",
        input: "hello",
        output:
          "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
      },
      {
        title: "Add punctuation",
        description: "Add one exclamation point to the five letters of hello.",
        input: "hello!",
        output:
          "ce06092fb948d9ffac7d1a376e404b26b7575bcc11ee05a4615fef4fec3a308b",
      },
      {
        title: "Final newline",
        description:
          "Hash hello followed by one line feed (LF), as in a text file ending with a newline.",
        input: "hello\n",
        output:
          "5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03",
      },
      {
        title: "Hash Password",
        description:
          "This example uses dummy text. Keep real passwords out of this tool. Use a dedicated password hashing library for password storage.",
        input: "my-secret-password",
        output:
          "a9c90c47c231afb31950169ccb89951337eb0689d31660e32c34835bb7018c0c",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: async (input) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(input.input);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return { output: hashHex };
  },
});
