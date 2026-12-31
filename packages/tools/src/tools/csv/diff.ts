import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { readCsvTable, indexByKey } from "./records";

const inputSchema = z.object({
  input1: z.string().describe("First CSV string"),
  input2: z.string().describe("Second CSV string"),
});

const outputSchema = z.object({
  identical: z.boolean().describe("Whether the CSVs are identical"),
  headerDiff: z.object({
    added: z.array(z.string()),
    removed: z.array(z.string()),
    common: z.array(z.string()),
  }),
  rowDiff: z.object({
    added: z.number().describe("Rows only in second CSV"),
    removed: z.number().describe("Rows only in first CSV"),
    modified: z.number().describe("Rows with different values"),
    unchanged: z.number().describe("Identical rows"),
  }),
  details: z.array(
    z.object({
      row: z.number(),
      type: z.enum(["added", "removed", "modified"]),
      data: z.record(z.string(), z.unknown()),
      changes: z.array(z.string()).optional(),
    })
  ),
});

const optionsSchema = z.object({
  header: z.boolean().default(true).describe("First row is header"),
  delimiter: z.string().max(1).optional().describe("Column delimiter"),
  keyColumn: z
    .string()
    .optional()
    .describe("Column to use as unique key for matching rows"),
  maxDetails: z
    .number()
    .int()
    .min(0)
    .max(1000)
    .default(100)
    .describe("Maximum detail entries"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

interface DetailEntry {
  row: number;
  type: "added" | "removed" | "modified";
  data: Record<string, unknown>;
  changes?: string[];
}

/**
 * Compares two CSV files and returns differences.
 */
function execute(input: Input, options?: Options): Output {
  const header = options?.header ?? true;
  const delimiter = options?.delimiter;
  const keyColumn = options?.keyColumn;
  const maxDetails = options?.maxDetails ?? 100;

  const first = readCsvTable(input.input1, delimiter, header, "First CSV");
  const second = readCsvTable(input.input2, delimiter, header, "Second CSV");
  const { rows: data1, columns: headers1 } = first;
  const { rows: data2, columns: headers2 } = second;
  const headerSet1 = new Set(headers1);
  const headerSet2 = new Set(headers2);

  const headerDiff = {
    added: headers2.filter((h) => !headerSet1.has(h)),
    removed: headers1.filter((h) => !headerSet2.has(h)),
    common: headers1.filter((h) => headerSet2.has(h)),
  };

  // Compare rows
  const details: DetailEntry[] = [];
  let added = 0;
  let removed = 0;
  let modified = 0;
  let unchanged = 0;

  if (keyColumn) {
    // Key-based comparison
    const map1 = indexByKey(first, keyColumn);
    const map2 = indexByKey(second, keyColumn);

    // Find removed and modified
    for (const [key, index] of map1) {
      const row1 = data1[index]!;
      const match = map2.get(key);
      const row2 = match === undefined ? undefined : data2[match];
      if (!row2) {
        removed++;
        if (details.length < maxDetails) {
          details.push({ row: -1, type: "removed", data: row1 });
        }
      } else {
        const changes: string[] = [];
        for (const col of headerDiff.common) {
          if (row1[col] !== row2[col]) {
            changes.push(col);
          }
        }
        if (changes.length > 0) {
          modified++;
          if (details.length < maxDetails) {
            details.push({ row: -1, type: "modified", data: row2, changes });
          }
        } else {
          unchanged++;
        }
      }
    }

    // Find added
    for (const [key, index] of map2) {
      const row2 = data2[index]!;
      if (!map1.has(key)) {
        added++;
        if (details.length < maxDetails) {
          details.push({ row: -1, type: "added", data: row2 });
        }
      }
    }
  } else {
    // Position-based comparison
    const maxLen = Math.max(data1.length, data2.length);

    for (let i = 0; i < maxLen; i++) {
      const row1 = data1[i];
      const row2 = data2[i];

      if (!row1) {
        added++;
        if (details.length < maxDetails && row2) {
          details.push({ row: i, type: "added", data: row2 });
        }
      } else if (!row2) {
        removed++;
        if (details.length < maxDetails) {
          details.push({ row: i, type: "removed", data: row1 });
        }
      } else {
        const changes: string[] = [];
        for (const col of headerDiff.common) {
          if (row1[col] !== row2[col]) {
            changes.push(col);
          }
        }
        if (changes.length > 0) {
          modified++;
          if (details.length < maxDetails) {
            details.push({ row: i, type: "modified", data: row2, changes });
          }
        } else {
          unchanged++;
        }
      }
    }
  }

  const identical =
    headerDiff.added.length === 0 &&
    headerDiff.removed.length === 0 &&
    added === 0 &&
    removed === 0 &&
    modified === 0;

  return {
    identical,
    headerDiff,
    rowDiff: { added, removed, modified, unchanged },
    details,
  };
}

/**
 * CSV Diff tool.
 * Compares two CSV files and shows differences.
 */
export const csvDiff = defineTool({
  meta: {
    id: "csv/diff",
    name: "CSV Diff",
    description:
      "Free online CSV diff tool — compare two CSV files and show row-level differences instantly in your browser. No data is stored. Supports key-column matching, header change detection, added/removed/modified row tracking, and custom delimiters.",
    category: "csv",
    tier: ToolTier.CLIENT,
    keywords: [
      "csv",
      "diff",
      "compare",
      "difference",
      "merge",
      "structural",
      "row",
      "column",
    ],
    ui: { outputRenderer: "json-tree" },
    examples: [
      {
        title: "Compare user lists by ID column",
        description:
          "Detect added, removed, and modified rows between two CSV versions using the id column as key",
        input: {
          input1:
            "id,name,email,role\n1,Alice,alice@example.com,admin\n2,Bob,bob@example.com,editor\n3,Carol,carol@example.com,viewer",
          input2:
            "id,name,email,role\n1,Alice,alice@example.com,admin\n2,Bob,bob@example.com,admin\n4,Dave,dave@example.com,editor",
        },
        options: { keyColumn: "id" },
        output:
          '{\n  "identical": false,\n  "headerDiff": {\n    "added": [],\n    "removed": [],\n    "common": [\n      "id",\n      "name",\n      "email",\n      "role"\n    ]\n  },\n  "rowDiff": {\n    "added": 1,\n    "removed": 1,\n    "modified": 1,\n    "unchanged": 1\n  },\n  "details": [\n    {\n      "row": -1,\n      "type": "modified",\n      "data": {\n        "id": "2",\n        "name": "Bob",\n        "email": "bob@example.com",\n        "role": "admin"\n      },\n      "changes": [\n        "role"\n      ]\n    },\n    {\n      "row": -1,\n      "type": "removed",\n      "data": {\n        "id": "3",\n        "name": "Carol",\n        "email": "carol@example.com",\n        "role": "viewer"\n      }\n    },\n    {\n      "row": -1,\n      "type": "added",\n      "data": {\n        "id": "4",\n        "name": "Dave",\n        "email": "dave@example.com",\n        "role": "editor"\n      }\n    }\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
