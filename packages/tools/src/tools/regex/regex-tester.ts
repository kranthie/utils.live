import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

/**
 * Maximum input string length to limit ReDoS impact.
 */
const MAX_INPUT_LENGTH = 100_000;

/**
 * Maximum pattern length to limit complexity.
 */
const MAX_PATTERN_LENGTH = 1000;

/**
 * Detects potentially catastrophic regex patterns that could cause ReDoS.
 * Checks for common vulnerable constructs: nested quantifiers, overlapping alternations.
 */
function isSafeRegex(pattern: string): boolean {
  // Detect nested quantifiers: (a+)+, (a*)+, (a+)*, (a{1,})+, etc.
  // These are the primary cause of catastrophic backtracking.
  // Pattern: quantifier followed by another quantifier on a group
  const nestedQuantifiers =
    /(\+|\*|\{[0-9]+,\s*[0-9]*\})\s*\)(\+|\*|\?|\{[0-9]+,\s*[0-9]*\})/;
  if (nestedQuantifiers.test(pattern)) {
    return false;
  }

  // Detect overlapping alternation with quantifiers: (a|a)+, ([a-c]|[b-d])+
  // Simplified check: group with alternation followed by quantifier
  const overlappingAltWithQuantifier = /\([^)]*\|[^)]*\)(\+|\*|\{[0-9]+,)/;
  if (overlappingAltWithQuantifier.test(pattern)) {
    // Additional check: are the alternatives potentially overlapping?
    const groupMatch = pattern.match(/\(([^)]*\|[^)]*)\)(\+|\*|\{)/);
    if (groupMatch) {
      const alternatives = groupMatch[1]!.split("|");
      // If any two alternatives could match the same character, it's dangerous
      for (let i = 0; i < alternatives.length; i++) {
        for (let j = i + 1; j < alternatives.length; j++) {
          const a = alternatives[i]!.trim();
          const b = alternatives[j]!.trim();
          if (a === b) return false; // identical alternatives
          // Single char overlap check
          if (a.length === 1 && b.length === 1 && a === b) return false;
        }
      }
    }
  }

  return true;
}

const inputSchema = z.object({
  input: z
    .string()
    .max(
      MAX_INPUT_LENGTH,
      `Input must be at most ${MAX_INPUT_LENGTH} characters`
    )
    .describe("Test string to match against"),
});

const optionsSchema = z.object({
  pattern: z
    .string()
    .max(
      MAX_PATTERN_LENGTH,
      `Pattern must be at most ${MAX_PATTERN_LENGTH} characters`
    )
    .default("\\w+")
    .describe(
      "Uses JavaScript regex syntax. With the default flags, \\A, \\Z and \\z match the letters A, Z and z. Use ^ for the start of the input and $ for the end. With m, ^ and $ also match line boundaries."
    ),
  flags: z.string().default("g").describe("Regex flags (g, i, m, s, u, y)"),
});

// Keep only ranges for inspection. Captures in lookaheads can overlap and
// copying every captured string could multiply the size of the input.
const MAX_PREVIEW_MATCHES = 500;
const MAX_PREVIEW_GROUPS = 4000;
const previewMatchSchema = z.object({
  start: z.number(),
  end: z.number(),
  captures: z.array(
    z.object({
      index: z.number().nullable(),
      name: z.string().optional(),
      range: z.tuple([z.number(), z.number()]).nullable(),
    })
  ),
});
export type RegexPreviewMatch = z.infer<typeof previewMatchSchema>;

const outputSchema = z.object({
  preview: z.array(previewMatchSchema),
  flags: z.string(),
  output: z.string().describe("Match results with highlighted positions"),
  matches: z.array(z.string()).describe("Array of matched strings"),
  matchCount: z.number().describe("Total number of matches"),
  isMatch: z.boolean().describe("Whether the pattern matched at all"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input, options?: Options): Output {
  const pattern = options?.pattern ?? "\\w+";
  const flags = options?.flags ?? "g";

  // Check for potentially catastrophic regex patterns (ReDoS protection)
  if (!isSafeRegex(pattern)) {
    throw new Error(
      "Potentially unsafe regex pattern detected (catastrophic backtracking risk). " +
        "Avoid nested quantifiers like (a+)+, (a|a)+, or ([a-z]+)*. " +
        "Consider rewriting your pattern to avoid ambiguous repetition."
    );
  }

  let regex: RegExp;
  try {
    // Request capture spans from the same match operation, including spans
    // outside the full match in lookbehind and lookahead assertions.
    const indices = "hasIndices" in RegExp.prototype && !flags.includes("d");
    regex = new RegExp(pattern, indices ? flags + "d" : flags);
  } catch (e) {
    throw new Error(`Invalid regex pattern: ${(e as Error).message}`);
  }

  const text = input.input;
  const matches: string[] = [];
  const preview: RegexPreviewMatch[] = [];
  const lines: string[] = [];
  let indicator = "         ";
  let lastEnd = 0;
  let groupBudget = MAX_PREVIEW_GROUPS;

  function record(m: RegExpExecArray): void {
    const start = m.index;
    const end = start + m[0].length;
    matches.push(m[0]);
    lines.push(`Match ${matches.length}: "${m[0]}" (position ${start}-${end})`);
    indicator += " ".repeat(start - lastEnd) + "^".repeat(end - start);
    lastEnd = end;

    if (
      !m.indices ||
      preview.length >= MAX_PREVIEW_MATCHES ||
      groupBudget < m.length - 1
    )
      return;
    const captures: RegexPreviewMatch["captures"] = m.indices
      .slice(1)
      .map((range, i) => ({
        index: i + 1,
        range: range ?? null,
      }));
    for (const [name, range] of Object.entries(m.indices.groups ?? {})) {
      // A matched named group shares its indices with the numbered one.
      // Undefined captures cannot be mapped by value. Never guess the index.
      const index = range ? m.indices.indexOf(range) : -1;
      if (index > 0) captures[index - 1]!.name = name;
      else captures.push({ index: null, name, range: range ?? null });
    }
    if (captures.length > groupBudget) {
      groupBudget = 0;
      return;
    }
    groupBudget -= captures.length;
    preview.push({ start, end, captures });
  }

  if (regex.global) {
    for (const match of text.matchAll(regex)) record(match);
  } else {
    const match = regex.exec(text);
    if (match) record(match);
  }

  lines.unshift(
    `Pattern: /${pattern}/${flags}`,
    `Matches: ${matches.length}`,
    ""
  );
  if (matches.length) {
    lines.push("", "Input:   " + text, indicator);
  } else {
    lines.push("No matches found.");
  }

  return {
    preview,
    flags,
    output: lines.join("\n"),
    matches,
    matchCount: matches.length,
    isMatch: matches.length > 0,
  };
}

export const regexTester = defineTool({
  meta: {
    id: "regex/regex-tester",
    name: "Regex Tester",
    description:
      "Highlight JavaScript regex matches, inspect positions and capture groups, and run reusable test cases. Export a suite as JSON or save it on this device.",
    category: "regex",
    subgroup: "Regex Tools",
    tier: ToolTier.CLIENT,
    keywords: [
      "regex",
      "test",
      "match",
      "pattern",
      "regular expression",
      "live",
      "highlight",
      "debugger",
      "playground",
      "regex tester online",
      "regex checker",
      "regex validator",
      "regexp tester",
    ],
    examples: [
      {
        title: "Test email extraction pattern with match positions",
        description: "Use a regex pattern to find email addresses in text",
        input:
          "Contact us at support@example.com or sales@company.org for help.",
        options: { pattern: "[\\w.-]+@[\\w.-]+\\.\\w+", flags: "g" },
        output:
          'Pattern: /[\\w.-]+@[\\w.-]+\\.\\w+/g\nMatches: 2\n\nMatch 1: "support@example.com" (position 14-33)\nMatch 2: "sales@company.org" (position 37-54)\n\nInput:   Contact us at support@example.com or sales@company.org for help.\n                       ^^^^^^^^^^^^^^^^^^^    ^^^^^^^^^^^^^^^^^',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
