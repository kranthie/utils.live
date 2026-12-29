import { z } from "zod";
import * as diff from "diff";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input1: z.string().describe("First text"),
  input2: z.string().describe("Second text"),
});

const outputSchema = z.object({
  identical: z.boolean().describe("Whether texts are identical"),
  changes: z
    .array(
      z.object({
        type: z.enum(["added", "removed", "unchanged"]),
        value: z.string(),
        count: z.number().optional(),
      })
    )
    .describe("List of changes"),
  stats: z.object({
    additions: z.number(),
    deletions: z.number(),
    unchanged: z.number(),
  }),
});

const optionsSchema = z.object({
  ignoreWhitespace: z
    .boolean()
    .default(false)
    .describe("Ignore whitespace changes"),
  ignoreCase: z
    .boolean()
    .default(false)
    .describe("Case-insensitive comparison"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Compares two texts and shows differences.
 */
function execute(input: Input, options?: Options): Output {
  const ignoreWhitespace = options?.ignoreWhitespace ?? false;
  const ignoreCase = options?.ignoreCase ?? false;

  let text1 = input.input1;
  let text2 = input.input2;

  if (ignoreCase) {
    text1 = text1.toLowerCase();
    text2 = text2.toLowerCase();
  }

  if (ignoreWhitespace) {
    text1 = text1.replace(/\s+/g, " ").trim();
    text2 = text2.replace(/\s+/g, " ").trim();
  }

  // Keep whitespace changes unless explicitly normalized above. The
  // synchronous comparison runs locally, so stop before an expensive edit
  // path blocks the editor. diff v5 supports these limits at runtime.
  const limits = { ignoreWhitespace: false, maxEditLength: 1600, timeout: 800 };
  const changes = diff.diffWordsWithSpace(text1, text2, limits);
  if (!changes) {
    throw new Error(
      "Too many word changes. Compare smaller sections or use Git Diff Viewer for a line comparison."
    );
  }

  let additions = 0;
  let deletions = 0;
  let unchanged = 0;

  const formattedChanges = changes.map((change) => {
    const wordCount = change.value
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0).length;

    if (change.added) {
      additions += wordCount;
      return { type: "added" as const, value: change.value, count: wordCount };
    } else if (change.removed) {
      deletions += wordCount;
      return {
        type: "removed" as const,
        value: change.value,
        count: wordCount,
      };
    } else {
      unchanged += wordCount;
      return {
        type: "unchanged" as const,
        value: change.value,
        count: wordCount,
      };
    }
  });

  return {
    identical: text1 === text2,
    changes: formattedChanges,
    stats: {
      additions,
      deletions,
      unchanged,
    },
  };
}

/**
 * Text Diff tool.
 * Side-by-side text comparison.
 */
export const textDiff = defineTool({
  meta: {
    id: "text/diff",
    name: "Text Diff",
    description:
      "Free online text diff tool — compare two texts and highlight word-level differences instantly in your browser. No data is stored. Supports whitespace-insensitive and case-insensitive comparison modes.",
    category: "text",
    subgroup: "Comparison",
    tier: ToolTier.CLIENT,
    keywords: ["diff", "compare", "difference", "changes", "text"],
    examples: [
      {
        title: "Compare two sentences",
        description: "Show word-level differences between two texts",
        input: { input1: "The quick brown fox", input2: "The slow brown cat" },
        output:
          '{\n  "identical": false,\n  "changes": [\n    {\n      "type": "unchanged",\n      "value": "The ",\n      "count": 1\n    },\n    {\n      "type": "removed",\n      "value": "quick",\n      "count": 1\n    },\n    {\n      "type": "added",\n      "value": "slow",\n      "count": 1\n    },\n    {\n      "type": "unchanged",\n      "value": " brown ",\n      "count": 1\n    },\n    {\n      "type": "removed",\n      "value": "fox",\n      "count": 1\n    },\n    {\n      "type": "added",\n      "value": "cat",\n      "count": 1\n    }\n  ],\n  "stats": {\n    "additions": 2,\n    "deletions": 2,\n    "unchanged": 2\n  }\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
