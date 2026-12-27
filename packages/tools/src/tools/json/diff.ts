import type { Node } from "jsonc-parser";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolExecutionError, ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import {
  INPUT_INVALID_FORMAT,
  JSON_PARSE_ERROR,
  LIMIT_SIZE,
} from "../../core/error-codes";
import { sameDecimal } from "./decimal";
import { parseSourceTree } from "./parse-source-tree";

const inputSchema = z.object({
  input1: z.string().describe("First JSON string"),
  input2: z.string().describe("Second JSON string"),
});

const outputSchema = z.object({
  output: z.string().describe("JSON report preserving exact numeric values"),
  patch: z
    .string()
    .describe("JSON Patch from the original to the modified value"),
  identical: z.boolean().describe("Whether the JSONs are identical"),
  differences: z
    .array(
      z.object({
        path: z.string(),
        pointer: z.string().describe("JSON Pointer (RFC 6901)"),
        type: z.enum(["added", "removed", "changed", "type_changed"]),
        oldValue: z.unknown().optional(),
        newValue: z.unknown().optional(),
        // Keep the exact source for display, even when JS can round trip it.
        oldValueJson: z.string().optional(),
        newValueJson: z.string().optional(),
      })
    )
    .describe("List of differences"),
  summary: z.object({
    added: z.number(),
    removed: z.number(),
    changed: z.number(),
    total: z.number(),
  }),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

type Difference = Output["differences"][number];
type Side = "first" | "second";

function parseInput(source: string, side: Side): Node {
  try {
    return parseSourceTree(source, 100_000);
  } catch (error) {
    throw createToolError({
      code: error instanceof ToolExecutionError ? error.code : JSON_PARSE_ERROR,
      message: `Cannot compare ${side} input: ${error instanceof Error ? error.message : "Invalid JSON"}`,
    });
  }
}

function members(node: Node, side: Side): Map<string, Node> {
  const fields = new Map<string, Node>();
  for (const member of node.children ?? []) {
    const [name, value] = member.children!;
    const key = name!.value as string;
    if (fields.has(key)) {
      throw createToolError({
        code: INPUT_INVALID_FORMAT,
        message: `Duplicate key ${JSON.stringify(key)} in the ${side} input. Rename or remove one occurrence to compare unambiguously.`,
      });
    }
    fields.set(key, value!);
  }
  return fields;
}

function raw(source: string, node: Node): string {
  return source.slice(node.offset, node.offset + node.length);
}

// Added, removed or replaced objects also need duplicate-key and precision
// checks. Continue checking siblings after a lossy number to catch duplicates.
function canRoundTrip(source: string, node: Node, side: Side): boolean {
  if (node.type === "number") {
    return (
      Number.isFinite(node.value) &&
      sameDecimal(raw(source, node), String(node.value))
    );
  }
  const children =
    node.type === "object"
      ? members(node, side).values()
      : (node.children ?? []);
  let exact = true;
  for (const child of children) {
    if (!canRoundTrip(source, child, side)) exact = false;
  }
  return exact;
}

function execute({ input1, input2 }: Input): Output {
  const differences: Difference[] = [];
  const entries: string[] = [];
  const operations: string[] = [];
  let characters = 0;

  function record(
    path: string,
    pointer: string,
    type: Difference["type"],
    before?: Node,
    after?: Node
  ): void {
    const diff: Difference = { path, pointer, type };
    const fields = [`"path": ${JSON.stringify(path)}`, `"type": "${type}"`];
    // Concatenate only strictly validated JSON values. These fragments preserve
    // numbers even inside subtrees and in browsers without JSON.rawJSON.
    if (before) {
      const value = raw(input1, before);
      fields.push(`"oldValue": ${value}`);
      if (canRoundTrip(input1, before, "first"))
        diff.oldValue = JSON.parse(value) as unknown;
      diff.oldValueJson = value;
    }
    if (after) {
      const value = raw(input2, after);
      fields.push(`"newValue": ${value}`);
      if (canRoundTrip(input2, after, "second"))
        diff.newValue = JSON.parse(value) as unknown;
      diff.newValueJson = value;
    }
    const entry = `    {\n      ${fields.join(",\n      ")}\n    }`;
    // A long shared key can otherwise expand into gigabytes of repeated paths.
    characters += entry.length;
    if (characters > 10 * 1024 * 1024) {
      throw createToolError({
        code: LIMIT_SIZE,
        message:
          "The diff report exceeds 10 million characters. Compare smaller sections of these documents.",
      });
    }
    const op =
      type === "added" ? "add" : type === "removed" ? "remove" : "replace";
    const value = after ? `, "value": ${diff.newValueJson!}` : "";
    operations.push(
      `  { "op": "${op}", "path": ${JSON.stringify(pointer)}${value} }`
    );
    entries.push(entry);
    differences.push(diff);
  }

  function compare(
    path: string,
    pointer: string,
    left?: Node,
    right?: Node
  ): void {
    if (!left) return record(path, pointer, "added", undefined, right);
    if (!right) return record(path, pointer, "removed", left);
    if (left.type !== right.type)
      return record(path, pointer, "type_changed", left, right);
    if (left.type === "object") {
      const a = members(left, "first");
      const b = members(right, "second");
      for (const key of new Set([...a.keys(), ...b.keys()])) {
        const part = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)
          ? `.${key}`
          : `[${JSON.stringify(key)}]`;
        const token = key.replaceAll("~", "~0").replaceAll("/", "~1");
        compare(path + part, `${pointer}/${token}`, a.get(key), b.get(key));
      }
    } else if (left.type === "array") {
      const a = left.children ?? [];
      const b = right.children ?? [];
      // JSON Patch applies operations sequentially. Append in ascending order
      // and remove trailing items from the end to keep indices valid.
      for (let i = 0; i < b.length; i++) {
        compare(`${path}[${i}]`, `${pointer}/${i}`, a[i], b[i]);
      }
      for (let i = a.length - 1; i >= b.length; i--) {
        compare(`${path}[${i}]`, `${pointer}/${i}`, a[i]);
      }
    } else if (
      left.type === "number"
        ? !sameDecimal(raw(input1, left), raw(input2, right))
        : left.value !== right.value
    ) {
      record(path, pointer, "changed", left, right);
    }
  }

  compare("$", "", parseInput(input1, "first"), parseInput(input2, "second"));
  const identical = differences.length === 0;
  const summary = {
    added: differences.filter((d) => d.type === "added").length,
    removed: differences.filter((d) => d.type === "removed").length,
    changed: differences.filter(
      (d) => d.type === "changed" || d.type === "type_changed"
    ).length,
    total: differences.length,
  };
  const list = identical ? "[]" : `[\n${entries.join(",\n")}\n  ]`;
  const counts = JSON.stringify(summary, null, 2).replaceAll("\n", "\n  ");
  const output = `{\n  "identical": ${identical},\n  "differences": ${list},\n  "summary": ${counts}\n}`;
  const patch = identical ? "[]" : `[\n${operations.join(",\n")}\n]`;
  return { output, patch, identical, differences, summary };
}

/**
 * JSON Diff tool.
 * Compares two JSON objects and shows differences.
 */
export const jsonDiff = defineTool({
  meta: {
    id: "json/diff",
    name: "JSON Diff",
    description:
      "Compare JSON documents side by side, inspect exact value changes, copy JSON Pointers and export a JSON Patch or change report. Runs locally in your browser.",
    category: "json",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: [
      "json",
      "diff",
      "compare",
      "difference",
      "merge",
      "json patch",
      "json pointer",
      "rfc 6902",
    ],
    ui: {
      inputLanguage: "json",
      outputRenderer: "diff",
      acceptedFileTypes: ["application/json", ".json"],
      downloadFormat: "json",
    },
    examples: [
      {
        title: "Changed Fields",
        description: "Compare two user objects with different values",
        input: {
          input1: '{"name": "Alice", "age": 30, "city": "Portland"}',
          input2: '{"name": "Alice", "age": 31, "city": "Seattle"}',
        },
        output:
          '{\n  "identical": false,\n  "differences": [\n    {\n      "path": "$.age",\n      "type": "changed",\n      "oldValue": 30,\n      "newValue": 31\n    },\n    {\n      "path": "$.city",\n      "type": "changed",\n      "oldValue": "Portland",\n      "newValue": "Seattle"\n    }\n  ],\n  "summary": {\n    "added": 0,\n    "removed": 0,\n    "changed": 2,\n    "total": 2\n  }\n}',
      },
      {
        title: "Added and Removed Keys",
        description: "Detect keys added or removed between two JSON objects",
        input: {
          input1: '{"id": 1, "name": "Alice", "role": "admin"}',
          input2: '{"id": 1, "name": "Alice", "email": "alice@example.com"}',
        },
        output:
          '{\n  "identical": false,\n  "differences": [\n    {\n      "path": "$.role",\n      "type": "removed",\n      "oldValue": "admin"\n    },\n    {\n      "path": "$.email",\n      "type": "added",\n      "newValue": "alice@example.com"\n    }\n  ],\n  "summary": {\n    "added": 1,\n    "removed": 1,\n    "changed": 0,\n    "total": 2\n  }\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
