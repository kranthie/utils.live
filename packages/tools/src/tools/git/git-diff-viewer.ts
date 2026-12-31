import { diffArrays } from "diff";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input1: z.string().describe("Original file content"),
  input2: z.string().describe("Modified file content"),
});
const optionsSchema = z.object({
  context: z
    .number()
    .int()
    .min(0)
    .max(20)
    .default(3)
    .describe("Unchanged lines around each change"),
  filename: z
    .string()
    .min(1)
    .max(256)
    .refine(
      (name) =>
        name
          .split("/")
          .every(
            (part) =>
              /^[a-zA-Z0-9_.-]+$/.test(part) &&
              part !== "." &&
              part !== ".." &&
              part.toLowerCase() !== ".git"
          ),
      "Enter a relative file path using letters, numbers, dots, hyphens and underscores."
    )
    .default("file.txt")
    .describe("Path used in the patch, relative to the repository root"),
});

const outputSchema = z.object({
  original: z.string().describe("Original content"),
  modified: z.string().describe("Modified content"),
  patch: z.string().describe("Unified diff of the two files"),
});

// Keep the line endings in each token. Git needs the no-newline marker
// immediately after each affected side, even inside a multi-change hunk.
function lines(source: string): string[] {
  const chunks = source.split("\n", 50001);
  if (chunks.length > 50000)
    throw new Error("Compare files with fewer than 50,000 lines.");
  const tail = chunks.pop()!;
  const complete = chunks.map((text) => text + "\n");
  if (tail) complete.push(tail);
  return complete;
}

function unifiedPatch(
  path: string,
  original: string,
  modified: string,
  context: number
): string {
  if (original === modified) return "";
  const limits = {
    maxEditLength: 2000,
    timeout: 800,
    comparator: (a: string, b: string) => a === b,
  };
  const changes = diffArrays(lines(original), lines(modified), limits);
  if (!changes)
    throw new Error(
      "Too many changes to build a patch. Compare smaller sections."
    );

  const rows: { old: number; next: number; body: string }[] = [];
  const hunks: { start: number; end: number }[] = [];
  let old = 0;
  let next = 0;
  for (const change of changes) {
    const prefix = change.added ? "+" : change.removed ? "-" : " ";
    if (prefix !== " ") {
      const start = Math.max(0, rows.length - context);
      const end = rows.length + change.value.length + context;
      const previous = hunks[hunks.length - 1];
      if (previous && previous.end >= start) previous.end = end;
      else hunks.push({ start, end });
    }
    for (const text of change.value) {
      const marker = text.endsWith("\n")
        ? ""
        : "\n\\ No newline at end of file\n";
      rows.push({ old, next, body: prefix + text + marker });
      if (!change.added) old++;
      if (!change.removed) next++;
    }
  }

  const range = (before: number, after: number): string => {
    const count = after - before;
    return String(count ? before + 1 : before) + "," + count;
  };
  let patch = "--- a/" + path + "\n+++ b/" + path + "\n";
  for (const { start, end } of hunks) {
    const first = rows[start]!;
    const last = rows[end] ?? { old, next };
    patch +=
      "@@ -" +
      range(first.old, last.old) +
      " +" +
      range(first.next, last.next) +
      " @@\n";
    patch += rows
      .slice(start, end)
      .map((row) => row.body)
      .join("");
  }
  return patch;
}

function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  const { input1: original, input2: modified } = input;
  const path = options?.filename ?? "file.txt";
  return {
    original,
    modified,
    patch: unifiedPatch(path, original, modified, options?.context ?? 3),
  };
}

const example = {
  input1: "const port = 3000;\nconst host = 'localhost';\nconst debug = false;",
  input2: "const port = 8080;\nconst host = 'localhost';\nconst debug = true;",
};

export const gitDiffViewer = defineTool({
  meta: {
    id: "git/git-diff-viewer",
    name: "Git Diff Viewer",
    description:
      "Free online git diff viewer — compare two text versions side by side with additions, deletions, and unchanged lines highlighted instantly in your browser. No data is stored. Set a relative file path and download a unified patch.",
    category: "git",
    tier: ToolTier.CLIENT,
    keywords: [
      "git",
      "diff",
      "compare",
      "unified",
      "patch",
      "merge",
      "changes",
      "side-by-side",
    ],
    examples: [
      {
        title: "Compare config file changes",
        description:
          "View a side-by-side diff showing port and debug flag changes in a config file",
        input: example,
        options: { filename: "config.js" },
        output: execute(example, { filename: "config.js", context: 3 }).patch,
      },
    ],
    ui: { outputRenderer: "diff", outputLanguage: "diff" },
  },
  inputSchema,
  optionsSchema,
  outputSchema,
  execute,
});
