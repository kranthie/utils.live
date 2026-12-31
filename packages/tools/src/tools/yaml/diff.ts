import { z } from "zod";
import { appendName } from "../json/flat-paths";
import { loadYaml } from "./parse-values";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input1: z.string().describe("First YAML string"),
  input2: z.string().describe("Second YAML string"),
});

const outputSchema = z.object({
  identical: z.boolean().describe("Whether the YAMLs are identical"),
  differences: z
    .array(
      z.object({
        path: z.string(),
        type: z.enum(["added", "removed", "changed", "type_changed"]),
        oldValue: z.unknown().optional(),
        newValue: z.unknown().optional(),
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

interface Difference {
  path: string;
  type: "added" | "removed" | "changed" | "type_changed";
  oldValue?: unknown;
  newValue?: unknown;
}

function getType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (value instanceof Date) return "date";
  if (value instanceof Uint8Array) return "binary";
  return typeof value;
}

function compareObjects(
  obj1: unknown,
  obj2: unknown,
  path: string = "$",
  differences: Difference[] = []
): Difference[] {
  const type1 = getType(obj1);
  const type2 = getType(obj2);

  if (type1 !== type2) {
    differences.push({
      path,
      type: "type_changed",
      oldValue: obj1,
      newValue: obj2,
    });
    return differences;
  }

  if (
    (type1 === "object" || type1 === "binary") &&
    obj1 !== null &&
    obj2 !== null
  ) {
    const record1 = obj1 as Record<string, unknown>;
    const record2 = obj2 as Record<string, unknown>;
    const allKeys = new Set([...Object.keys(record1), ...Object.keys(record2)]);

    for (const key of allKeys) {
      const newPath = appendName(path, key, ".");
      const hasKey1 = Object.hasOwn(record1, key);
      const hasKey2 = Object.hasOwn(record2, key);

      if (!hasKey1) {
        differences.push({
          path: newPath,
          type: "added",
          newValue: record2[key],
        });
      } else if (!hasKey2) {
        differences.push({
          path: newPath,
          type: "removed",
          oldValue: record1[key],
        });
      } else {
        compareObjects(record1[key], record2[key], newPath, differences);
      }
    }
  } else if (type1 === "array") {
    const arr1 = obj1 as unknown[];
    const arr2 = obj2 as unknown[];
    const maxLen = Math.max(arr1.length, arr2.length);

    for (let i = 0; i < maxLen; i++) {
      const newPath = `${path}[${i}]`;
      if (i >= arr1.length) {
        differences.push({ path: newPath, type: "added", newValue: arr2[i] });
      } else if (i >= arr2.length) {
        differences.push({ path: newPath, type: "removed", oldValue: arr1[i] });
      } else {
        compareObjects(arr1[i], arr2[i], newPath, differences);
      }
    }
  } else if (
    obj1 instanceof Date && obj2 instanceof Date
      ? obj1.getTime() !== obj2.getTime()
      : !Object.is(obj1, obj2)
  ) {
    differences.push({
      path,
      type: "changed",
      oldValue: obj1,
      newValue: obj2,
    });
  }

  return differences;
}

/**
 * Compares two YAML documents and returns differences.
 */
function execute(input: Input): Output {
  const parsed1 = loadYaml(input.input1, "first");
  const parsed2 = loadYaml(input.input2, "second");

  const differences = compareObjects(parsed1, parsed2);
  const summary = {
    added: differences.filter((d) => d.type === "added").length,
    removed: differences.filter((d) => d.type === "removed").length,
    changed: differences.filter(
      (d) => d.type === "changed" || d.type === "type_changed"
    ).length,
    total: differences.length,
  };

  return {
    identical: differences.length === 0,
    differences,
    summary,
  };
}

/**
 * YAML Diff tool.
 * Compares two YAML documents and shows differences.
 */
export const yamlDiff = defineTool({
  meta: {
    id: "yaml/diff",
    name: "YAML Diff",
    description:
      "Free online YAML diff tool — compare two YAML documents and see structural differences instantly in your browser. No data is stored. Shows added, removed, and changed keys by JSON path with a summary count.",
    category: "yaml",
    tier: ToolTier.CLIENT,
    keywords: [
      "yaml",
      "diff",
      "compare",
      "difference",
      "config",
      "merge",
      "structural",
      "deep-compare",
    ],
    ui: {
      outputRenderer: "json-tree",
    },
    examples: [
      {
        title: "Detect server config changes",
        description:
          "Compare two versions of a YAML server config to find changed host and port values",
        input: {
          input1:
            "server:\n  host: localhost\n  port: 3000\ndatabase:\n  url: postgres://localhost/dev\ndebug: true",
          input2:
            "server:\n  host: 0.0.0.0\n  port: 8080\ndatabase:\n  url: postgres://db.example.com/prod\ndebug: false",
        },
        output:
          '{\n  "identical": false,\n  "differences": [\n    {\n      "path": "$.server.host",\n      "type": "changed",\n      "oldValue": "localhost",\n      "newValue": "0.0.0.0"\n    },\n    {\n      "path": "$.server.port",\n      "type": "changed",\n      "oldValue": 3000,\n      "newValue": 8080\n    },\n    {\n      "path": "$.database.url",\n      "type": "changed",\n      "oldValue": "postgres://localhost/dev",\n      "newValue": "postgres://db.example.com/prod"\n    },\n    {\n      "path": "$.debug",\n      "type": "changed",\n      "oldValue": true,\n      "newValue": false\n    }\n  ],\n  "summary": {\n    "added": 0,\n    "removed": 0,\n    "changed": 4,\n    "total": 4\n  }\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
