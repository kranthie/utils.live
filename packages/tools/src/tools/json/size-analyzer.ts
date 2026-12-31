import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import type { Node } from "jsonc-parser";
import { parseSourceTree } from "./parse-source-tree";
import { appendName } from "./flat-paths";

const inputSchema = z.object({
  input: z.string().describe("JSON string to analyze"),
});

const outputSchema = z.object({
  totalSize: z.number().describe("Total size in bytes"),
  minifiedSize: z.number().describe("Minified size in bytes"),
  keyCount: z.number().describe("Total number of keys"),
  valueCount: z.number().describe("Total number of values"),
  depth: z.number().describe("Maximum nesting depth"),
  arrayCount: z.number().describe("Number of arrays"),
  objectCount: z.number().describe("Number of objects"),
  stringCount: z.number().describe("Number of string values"),
  numberCount: z.number().describe("Number of number values"),
  booleanCount: z.number().describe("Number of boolean values"),
  nullCount: z.number().describe("Number of null values"),
  largestKeys: z
    .array(
      z.object({
        path: z.string(),
        size: z.number(),
      })
    )
    .describe("Top 5 fields by minified UTF-8 value size in bytes"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute({ input }: Input): Output {
  const root = parseSourceTree(input, 100_000);
  const encoder = new TextEncoder();
  const result: Output = {
    totalSize: encoder.encode(input).length,
    minifiedSize: 0,
    keyCount: 0,
    valueCount: 0,
    depth: 0,
    arrayCount: 0,
    objectCount: 0,
    stringCount: 0,
    numberCount: 0,
    booleanCount: 0,
    nullCount: 0,
    largestKeys: [],
  };
  const bytes = (node: Node): number =>
    encoder.encode(input.slice(node.offset, node.offset + node.length)).length;

  // Compute subtree sizes once, from original tokens. A parent includes its
  // child names and punctuation, but its own label is outside its value.
  function measure(node: Node, path: string, depth: number): number {
    result.depth = Math.max(result.depth, depth);
    result.valueCount++;
    if (node.type === "object" || node.type === "array") {
      const children = node.children ?? [];
      let size = 2 + Math.max(children.length - 1, 0);
      if (node.type === "array") {
        result.arrayCount++;
        children.forEach((child, i) => {
          size += measure(child, `${path}[${i}]`, depth + 1);
        });
      } else {
        result.objectCount++;
        for (const member of children) {
          result.keyCount++;
          const [name, value] = member.children!;
          const keyPath = appendName(path, name!.value as string, ".");
          const valueSize = measure(value!, keyPath, depth + 1);
          size += bytes(name!) + 1 + valueSize;
          const largest = result.largestKeys;
          if (largest.length < 5 || valueSize > largest[4]!.size) {
            largest.push({ path: keyPath, size: valueSize });
            largest.sort((a, b) => b.size - a.size);
            if (largest.length > 5) largest.pop();
          }
        }
      }
      return size;
    }
    if (node.type === "string") result.stringCount++;
    else if (node.type === "number") result.numberCount++;
    else if (node.type === "boolean") result.booleanCount++;
    else if (node.type === "null") result.nullCount++;
    return bytes(node);
  }

  result.minifiedSize = measure(root, "", 0);
  return result;
}

/**
 * JSON Size Analyzer tool.
 * Analyzes JSON structure and size metrics.
 */
export const jsonSizeAnalyzer = defineTool({
  meta: {
    id: "json/size-analyzer",
    name: "JSON Size Analyzer",
    description:
      "Free online JSON size analyzer — measure JSON structure, nesting depth, and value type distribution instantly in your browser. No data is stored. Shows byte sizes, key counts, and largest entries.",
    category: "json",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["json", "size", "analyze", "metrics", "structure"],
    examples: [
      {
        title: "Analyze API Response",
        description: "Get size and structure metrics for a JSON API response",
        input:
          '{\n  "users": [\n    {"id": 1, "name": "Alice", "active": true},\n    {"id": 2, "name": "Bob", "active": false}\n  ],\n  "total": 2\n}',
        output:
          '{\n  "totalSize": 128,\n  "minifiedSize": 96,\n  "keyCount": 8,\n  "valueCount": 11,\n  "depth": 3,\n  "arrayCount": 1,\n  "objectCount": 3,\n  "stringCount": 2,\n  "numberCount": 3,\n  "booleanCount": 2,\n  "nullCount": 0,\n  "largestKeys": [\n    {\n      "path": "users",\n      "size": 76\n    },\n    {\n      "path": "users[0].name",\n      "size": 7\n    },\n    {\n      "path": "users[1].name",\n      "size": 5\n    },\n    {\n      "path": "users[1].active",\n      "size": 5\n    },\n    {\n      "path": "users[0].active",\n      "size": 4\n    }\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
