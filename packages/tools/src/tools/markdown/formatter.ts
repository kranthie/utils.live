import { z } from "zod";
import { fenceLines, markdownContent } from "./document-lines";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown content to format"),
});

const outputSchema = z.object({
  formatted: z.string().describe("Formatted Markdown"),
});

const optionsSchema = z.object({
  ensureBlankLines: z
    .boolean()
    .default(true)
    .describe("Ensure blank lines around headings and blocks"),
  normalizeHeadings: z
    .boolean()
    .default(true)
    .describe("Normalize heading markers (remove extra #)"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function normalizeHeading(line: string): string {
  // Only a whitespace-separated suffix is a closing sequence. Keep C# intact.
  return line.replace(
    /^(#{1,6})(?!#)[ \t]*(.*)$/,
    (_match, hashes: string, title: string) => {
      const text = title.replace(/[ \t]+#+$/, "");
      return text ? hashes + " " + text : hashes;
    }
  );
}

function execute(input: Input, options?: Options): Output {
  const ensureBlankLines = options?.ensureBlankLines ?? true;
  const normalizeHeadings = options?.normalizeHeadings ?? true;
  const eol = input.input.includes("\r\n") ? "\r\n" : "\n";
  const body = markdownContent(input.input);
  const metadata = input.input.slice(0, input.input.length - body.length);
  const lines = body.split(/\r?\n/);
  const fences = fenceLines(lines);
  const result: string[] = [];
  let blanks = 0;
  let separateNext = false;

  for (const [index, raw] of lines.entries()) {
    const fence = fences[index];
    if (fence === "content" || fence === "close") {
      result.push(raw);
      separateNext = fence === "close";
      continue;
    }
    if (!raw.trim()) {
      blanks++;
      continue;
    }

    let line = raw;
    if (!fence) {
      line = raw.trimEnd();
      if (normalizeHeadings) line = normalizeHeading(line);
      // Two spaces before a continuation are an intentional hard line break.
      if (
        raw.endsWith("  ") &&
        lines[index + 1]?.trim() &&
        !/^#{1,6}\s/.test(line)
      )
        line += "  ";
    }
    const heading = /^#{1,6}\s/.test(line);
    if (result.length) {
      const gap =
        ensureBlankLines && (separateNext || heading || fence === "open");
      if (blanks || gap) result.push("");
      if (blanks > 1) result.push("");
    }
    result.push(line);
    separateNext = heading;
    blanks = 0;
  }

  const formatted = metadata + result.join(eol);
  return { formatted: formatted.endsWith(eol) ? formatted : formatted + eol };
}

/**
 * Markdown Formatter tool.
 * Formats and beautifies Markdown content with consistent spacing.
 */
export const markdownFormatter = defineTool({
  meta: {
    id: "markdown/formatter",
    name: "Markdown Formatter",
    description:
      "Free online Markdown formatter — beautify and normalize Markdown with consistent spacing, proper heading structure, and trimmed whitespace instantly in your browser. No data is stored. Ensures blank lines around headings and code blocks, removes excessive blank lines.",
    category: "markdown",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["markdown", "format", "beautify", "prettify", "normalize"],
    examples: [
      {
        title: "Format messy markdown",
        description: "Add proper spacing around headings and blocks",
        input: "# Title\nSome text\n## Section\nMore text",
        output:
          '{\n  "formatted": "# Title\\n\\nSome text\\n\\n## Section\\n\\nMore text\\n"\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
