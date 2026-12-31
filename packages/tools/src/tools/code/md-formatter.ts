import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown text to format"),
});

const outputSchema = z.object({
  output: z.string().describe("Formatted Markdown text"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const raw = input.input;
  if (!raw.trim()) {
    throw new Error("Input cannot be empty");
  }

  const lines: string[] = [];
  let fence = "";
  let afterFence = false,
    list = false;
  for (const line of raw.split(/\r\n?|\n/)) {
    if (fence) {
      lines.push(line);
      if (line.trim().startsWith(fence) && new Set(line.trim()).size === 1) {
        fence = "";
        afterFence = true;
      }
      continue;
    }
    const opening = line.match(/^ {0,3}(\x60{3,}|~{3,})/)?.[1];
    const heading = /^#{1,6}(?!#)/.test(line);
    const item = /^(?:[-*+]|\d+[.)])\s/.test(line);
    if (
      (opening || heading || (item && !list) || afterFence) &&
      line.trim() &&
      lines.at(-1)
    )
      lines.push("");
    afterFence = false;
    if (opening) {
      fence = opening;
      lines.push(line);
      list = false;
      continue;
    }
    if (!/^\s/.test(line)) list = item;
    if (!line.trim()) {
      if (lines.length && (lines.at(-1) || lines.at(-2))) lines.push("");
      continue;
    }
    if (/^(?: {4}|\t)/.test(line)) {
      lines.push(line);
      continue;
    }
    const hardBreak = line.endsWith("  ");
    lines.push(
      line.trimEnd().replace(/^(#{1,6})([^\s#])/, "$1 $2") +
        (hardBreak ? "  " : "")
    );
  }
  if (!fence) while (lines.at(-1) === "") lines.pop();
  return { output: lines.join("\n") + (fence && !lines.at(-1) ? "" : "\n") };
}

export const mdFormatter = defineTool({
  meta: {
    id: "code/md-formatter",
    name: "Markdown Formatter",
    description:
      "Free online Markdown formatter — normalize spacing, add blank lines before headings and lists, trim trailing whitespace, and fix structure instantly in your browser. No data is stored.",
    category: "code",
    subgroup: "Formatters",
    tier: ToolTier.CLIENT,
    keywords: [
      "markdown",
      "md",
      "format",
      "prettify",
      "normalize",
      "spacing",
      "structure",
    ],
    examples: [
      {
        title: "Fix Markdown spacing",
        description: "Add proper blank lines before headings and lists",
        input: "# Title\nSome text.\n## Section\n- Item 1\n- Item 2",
        output: "# Title\nSome text.\n\n## Section\n\n- Item 1\n- Item 2\n",
      },
    ],
    ui: {
      inputLanguage: "markdown",
      outputLanguage: "markdown",
    },
  },
  inputSchema,
  outputSchema,
  execute,
});
