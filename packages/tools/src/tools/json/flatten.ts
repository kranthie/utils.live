import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import type { Node } from "jsonc-parser";
import { INPUT_INVALID_FORMAT, LIMIT_SIZE } from "../../core/error-codes";
import { appendName, delimiterSchema } from "./flat-paths";
import { formatJsonSource } from "./format-source";
import { parseSourceTree } from "./parse-source-tree";

const inputSchema = z.object({
  input: z.string().describe("JSON string to flatten"),
});

const outputSchema = z.object({
  output: z.string().describe("Flattened JSON string"),
  keyCount: z.number().describe("Number of keys in flattened object"),
});

const optionsSchema = z.object({
  delimiter: delimiterSchema,
  maxDepth: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum depth to flatten"),
  flattenArrays: z
    .boolean()
    .default(true)
    .describe("Flatten arrays with [index] notation"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function execute({ input }: Input, options?: Options): Output {
  const delimiter = delimiterSchema.parse(options?.delimiter);
  const root = parseSourceTree(input, 100_000);
  const entries: string[] = [];
  let length = 0;

  function visit(node: Node, prefix: string, depth: number): void {
    if (node.children?.length && depth < (options?.maxDepth ?? Infinity)) {
      if (node.type === "array" && (options?.flattenArrays ?? true)) {
        node.children.forEach((value, i) =>
          visit(value, `${prefix}[${i}]`, depth + 1)
        );
        return;
      }
      if (node.type === "object") {
        const names = new Set<string>();
        for (const member of node.children) {
          const [name, value] = member.children!;
          const key = name!.value as string;
          if (names.has(key)) {
            throw createToolError({
              code: INPUT_INVALID_FORMAT,
              message: `Duplicate member ${JSON.stringify(key)}. Rename or remove one before flattening.`,
            });
          }
          names.add(key);
          visit(value!, appendName(prefix, key, delimiter), depth + 1);
        }
        return;
      }
    }
    // The source is strict JSON. Splicing its exact value tokens avoids
    // rounding large IDs and also preserves subtrees at the depth limit.
    const entry =
      JSON.stringify(prefix) +
      ":" +
      input.slice(node.offset, node.offset + node.length);
    length += entry.length;
    if (length > 10 * 1024 * 1024) {
      throw createToolError({
        code: LIMIT_SIZE,
        message:
          "These paths expand beyond 10 million characters. Reduce the maximum depth or keep arrays together.",
      });
    }
    entries.push(entry);
  }

  visit(root, "", 0);
  return {
    output: formatJsonSource("{" + entries.join(",") + "}", 2),
    keyCount: entries.length,
  };
}

/**
 * JSON Flatten tool.
 * Flattens nested JSON into a single-level object.
 */
export const jsonFlatten = defineTool({
  meta: {
    id: "json/flatten",
    name: "JSON Flatten",
    description:
      "Free online JSON flattener — convert nested JSON into a single-level object with dot-notation keys instantly in your browser. No data is stored. Configurable delimiter, max depth, and array handling.",
    category: "json",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["json", "flatten", "nested", "denormalize", "dot notation"],
    examples: [
      {
        title: "Nested Object",
        description: "Flatten a nested object into dot-notation keys",
        input:
          '{"user":{"name":"Alice","address":{"city":"Portland","zip":"97201"}},"active":true}',
        output:
          '{\n  "user.name": "Alice",\n  "user.address.city": "Portland",\n  "user.address.zip": "97201",\n  "active": true\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
