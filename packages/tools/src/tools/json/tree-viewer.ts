import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { LIMIT_SIZE } from "../../core/error-codes";
import { parseSourceTree } from "./parse-source-tree";

const inputSchema = z.object({
  input: z.string().describe("JSON string to display as tree"),
});

const optionsSchema = z.object({
  maxDepth: z
    .number()
    .min(1)
    .max(20)
    .default(10)
    .describe("Maximum depth to display"),
  showTypes: z.boolean().default(true).describe("Show value types in output"),
  showValues: z.boolean().default(true).describe("Show primitive values"),
  indent: z
    .string()
    .max(16)
    .default("  ")
    .describe("Text view indentation string"),
});

const outputSchema = z.object({
  output: z.string().describe("Tree representation of JSON"),
  nodeCount: z.number().describe("Total number of nodes"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

type JsonNode = ReturnType<typeof parseSourceTree>;

/** Keep the text export in source order with the same exact values as the interactive tree. */
function execute(input: Input, options?: Options): Output {
  const {
    maxDepth = 10,
    showTypes = true,
    showValues = true,
    indent = "  ",
  } = options ?? {};
  const source = input.input;
  const root = parseSourceTree(source, 100_000);
  const lines: string[] = [];
  let nodeCount = 0;
  let characters = 0;

  function append(line: string): void {
    characters += line.length + (lines.length ? 1 : 0);
    if (characters > 5 * 1024 * 1024) {
      throw createToolError({
        code: LIMIT_SIZE,
        message:
          "The text tree exceeds 5,242,880 characters. Reduce the depth or indentation, or select a smaller JSON subtree.",
      });
    }
    lines.push(line);
  }

  function visit(
    node: JsonNode,
    depth: number,
    prefix: string,
    label: string
  ): void {
    nodeCount++;
    if (depth > maxDepth) {
      append(label + "... (max depth)");
      return;
    }
    if (node.type !== "object" && node.type !== "array") {
      const raw = source.slice(node.offset, node.offset + node.length);
      const suffix = showTypes ? ` (${node.type})` : "";
      append(label + (showValues ? raw + suffix : showTypes ? node.type : "…"));
      return;
    }
    const children = node.children ?? [];
    const count = children.length;
    const shape =
      node.type === "array" ? `[${count || ""}]` : `{${count || ""}}`;
    const kind = node.type === "array" ? "Array" : "Object";
    append(
      label + (count ? (showTypes ? kind : "") + shape : shape + " (empty)")
    );

    children.forEach((child, index) => {
      const last = index === count - 1;
      let line = prefix + (last ? "└── " : "├── ");
      const nextPrefix = prefix + (last ? " " : "│") + " " + indent;
      if (child.type === "property") {
        const [key, value] = child.children!;
        const name = key!.value as string;
        const escaped = JSON.stringify(name);
        line += (name ? escaped.slice(1, -1) : escaped) + ": ";
        visit(value!, depth + 1, nextPrefix, line);
      } else {
        visit(child, depth + 1, nextPrefix, line);
      }
    });
  }

  visit(root, 0, "", "");
  return { output: lines.join("\n"), nodeCount };
}

/**
 * JSON Tree Viewer tool.
 * Displays JSON as a hierarchical tree structure.
 */
export const jsonTreeViewer = defineTool({
  meta: {
    id: "json/tree-viewer",
    name: "JSON Tree Viewer",
    description:
      "Explore and search nested JSON, expand arrays and objects, copy exact values and JSON Pointers, and export a text tree in your browser.",
    category: "json",
    subgroup: "Core",
    ui: {
      inputLanguage: "json",
      outputLanguage: "plaintext",
      acceptedFileTypes: ["application/json", ".json", "text/*"],
    },
    tier: ToolTier.CLIENT,
    keywords: ["json", "tree", "view", "hierarchy", "structure"],
    examples: [
      {
        title: "Nested Object",
        description: "View a nested JSON object as an indented tree",
        input: '{"user":{"name":"Alice","roles":["admin","editor"]}}',
        output:
          'Object{1}\n└── user: Object{2}\n    ├── name: "Alice" (string)\n    └── roles: Array[2]\n        ├── "admin" (string)\n        └── "editor" (string)',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
