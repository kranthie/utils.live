import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import type { Node } from "jsonc-parser";
import { parseSourceTree } from "./parse-source-tree";
import { formatJsonSource } from "./format-source";

const inputSchema = z.object({
  input: z.string().describe("JSON string to process"),
});

const optionsSchema = z.object({
  removeEmptyStrings: z
    .boolean()
    .default(false)
    .describe("Also remove empty strings"),
  removeEmptyArrays: z
    .boolean()
    .default(false)
    .describe("Also remove empty arrays"),
  removeEmptyObjects: z
    .boolean()
    .default(false)
    .describe("Also remove empty objects"),
  indent: z
    .number()
    .int()
    .min(0)
    .max(8)
    .default(2)
    .describe("Indentation spaces for output"),
});

const outputSchema = z.object({
  output: z.string().describe("JSON with nulls removed"),
  removedCount: z
    .number()
    .describe("Number of null and selected empty values removed"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

function execute({ input }: Input, options?: Options): Output {
  const root = parseSourceTree(input, 100_000);
  const raw = (node: Node): string =>
    input.slice(node.offset, node.offset + node.length);
  let removedCount = 0;

  function clean(node: Node): string | undefined {
    if (node.type === "object" || node.type === "array") {
      const kept: string[] = [];
      for (const child of node.children ?? []) {
        if (child.type === "property") {
          const [name, value] = child.children!;
          const cleaned = clean(value!);
          if (cleaned !== undefined) kept.push(raw(name!) + ":" + cleaned);
        } else {
          const cleaned = clean(child);
          if (cleaned !== undefined) kept.push(cleaned);
        }
      }
      const array = node.type === "array";
      const prune = array
        ? options?.removeEmptyArrays
        : options?.removeEmptyObjects;
      if (kept.length || !prune || node === root) {
        return array ? "[" + kept.join(",") + "]" : "{" + kept.join(",") + "}";
      }
    } else if (
      node.type !== "null" &&
      !(
        options?.removeEmptyStrings &&
        node.type === "string" &&
        node.value === ""
      )
    ) {
      return raw(node);
    }
    // The root has no parent to remove it from. Always return a JSON value.
    if (node === root) return raw(node);
    removedCount++;
    return undefined;
  }

  return {
    output: formatJsonSource(clean(root)!, options?.indent ?? 2),
    removedCount,
  };
}

/**
 * JSON Remove Nulls tool.
 * Removes null values from JSON objects and arrays.
 */
export const jsonRemoveNulls = defineTool({
  meta: {
    id: "json/remove-nulls",
    name: "JSON Remove Nulls",
    description:
      "Free online JSON null remover — strip null values from JSON objects and arrays instantly in your browser. No data is stored. Optionally removes empty strings, arrays, and objects.",
    category: "json",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["json", "null", "remove", "clean", "filter"],
    examples: [
      {
        title: "Clean Nulls",
        description: "Remove null values from a user profile object",
        input: '{"name": "Alice", "email": null, "age": 30, "phone": null}',
        output: '{\n  "name": "Alice",\n  "age": 30\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
