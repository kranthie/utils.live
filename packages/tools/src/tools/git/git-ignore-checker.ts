import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe(".gitignore content"),
});
const optionsSchema = z.object({
  filePath: z
    .string()
    .max(4096)
    .default("src/index.ts")
    .describe("Relative path to check. End with a slash to check a directory."),
});
const outputSchema = z.object({ output: z.string().describe("Check results") });

/** A wildcard matches within one segment. Keep regex punctuation literal. */
function matchComponent(glob: string, name: string): boolean {
  let i = 0,
    j = 0,
    star = -1,
    retry = 0;
  while (j < name.length) {
    const ch = glob[i];
    if (ch === "*") {
      star = i++;
      retry = j;
      continue;
    }
    let hit = ch === "?" || ch === name[j];
    let step = 1;
    if (ch === "\\" && i + 1 < glob.length) {
      hit = glob[i + 1] === name[j];
      step = 2;
    }
    if (ch === "[") {
      const end = glob.indexOf("]", i + 1);
      if (end > i + 1) {
        const body = glob.slice(i + 1, end);
        const negated = body.startsWith("!") || body.startsWith("^");
        hit = false;
        for (let k = negated ? 1 : 0; k < body.length; k++) {
          if (body[k + 1] === "-" && body[k + 2] !== undefined) {
            hit ||= name[j]! >= body[k]! && name[j]! <= body[k + 2]!;
            k += 2;
          } else hit ||= name[j] === body[k];
        }
        if (negated) hit = !hit;
        step = end - i + 1;
      }
    }
    if (hit) {
      i += step;
      j++;
      continue;
    }
    if (star === -1) return false;
    i = star + 1;
    j = ++retry;
  }
  while (glob[i] === "*") i++;
  return i === glob.length;
}

/** Return matching path depths, including parents. A final double star needs a child. */
function matchingDepths(
  pattern: string,
  parts: string[],
  directory: boolean
): number[] {
  const folderOnly = pattern.endsWith("/");
  const body = folderOnly ? pattern.slice(0, -1) : pattern;
  const limit = parts.length - (folderOnly && !directory ? 1 : 0);
  if (!body || limit < 1) return [];
  if (!body.includes("/"))
    return parts
      .slice(0, limit)
      .flatMap((part, i) => (matchComponent(body, part) ? [i + 1] : []));
  const segments = body.replace(/^\//, "").split("/");
  let positions = [0];
  for (const [i, glob] of segments.entries()) {
    if (!positions.length) return [];
    if (glob === "**") {
      const first = positions[0]! + (i === segments.length - 1 ? 1 : 0);
      positions = Array.from(
        { length: Math.max(0, limit - first + 1) },
        (_, k) => first + k
      );
    } else
      positions = positions
        .filter((pos) => pos < limit && matchComponent(glob, parts[pos]!))
        .map((pos) => pos + 1);
  }
  return positions;
}

function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  if (!input.input.trim()) throw new Error("Input cannot be empty");
  const filePath = (options?.filePath ?? "src/index.ts")
    .replaceAll("\\", "/")
    .replace(/^(\.\/)+/, "")
    .replace(/^\/+/, "");
  const directory = filePath.endsWith("/");
  const parts = filePath.split("/").filter(Boolean);
  if (!parts.length || parts.some((part) => part === ".." || part === "."))
    throw new Error(
      "Enter a relative path without parent or current directory segments."
    );
  const ignored = Array<boolean>(parts.length).fill(false);
  const matchedPatterns: { pattern: string; ignored: boolean }[] = [];
  const patterns = input.input.split(/\r\n?|\n/);
  if (patterns.length * parts.length > 500_000)
    throw new Error("Use a shorter path or fewer ignore rules for this check.");
  for (const raw of patterns) {
    let end = raw.length;
    while (end > 0 && raw[end - 1] === " " && raw[end - 2] !== "\\") end--;
    const pattern = raw.slice(0, end);
    if (!pattern || pattern.startsWith("#")) continue;
    const negated = pattern.startsWith("!");
    const depths = matchingDepths(
      negated ? pattern.slice(1) : pattern,
      parts,
      directory
    );
    if (!depths.length) continue;
    for (const depth of depths) ignored[depth - 1] = !negated;
    matchedPatterns.push({ pattern, ignored: !negated });
  }
  const blocked = ignored.indexOf(true);
  const isIgnored = blocked !== -1;
  const lines: string[] = [];
  lines.push(`File: ${filePath}`);
  lines.push(`Status: ${isIgnored ? "IGNORED" : "NOT IGNORED"}`);
  lines.push("");
  if (matchedPatterns.length > 0) {
    lines.push("Matching patterns:");
    for (const m of matchedPatterns) {
      lines.push(`  ${m.pattern} -> ${m.ignored ? "ignores" : "includes"}`);
    }
  } else {
    lines.push("No matching patterns found.");
  }

  if (isIgnored && blocked < parts.length - 1)
    lines.push(
      "",
      "Excluded parent directory: " +
        parts.slice(0, blocked + 1).join("/") +
        "/. Include the parent before adding a file exception."
    );
  return { output: lines.join("\n") };
}

export const gitIgnoreChecker = defineTool({
  meta: {
    id: "git/git-ignore-checker",
    name: "Git Ignore Checker",
    description:
      "Free online .gitignore checker — paste your .gitignore rules and test whether a file path is ignored or tracked instantly in your browser. No data is stored. Shows matching patterns, supports negation rules, globs, directory patterns, and comments.",
    category: "git",
    tier: ToolTier.CLIENT,
    keywords: [
      "git",
      "gitignore",
      "check",
      "match",
      "pattern",
      "glob",
      "ignore",
      "tracked",
    ],
    examples: [
      {
        title: "Check source file against common rules",
        description:
          "Verify that src/index.ts is not ignored by standard .gitignore patterns (change the File path option to test other files)",
        input: "node_modules/\n.env\n.env.local\ndist/\n*.log",
        output:
          "File: src/index.ts\nStatus: NOT IGNORED\n\nNo matching patterns found.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
