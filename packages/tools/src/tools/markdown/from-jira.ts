import { z } from "zod";
import { stashFragments } from "./code-fragments";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Jira wiki markup text to convert to markdown"),
});

const outputSchema = z.object({
  output: z.string().describe("Markdown formatted text"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Converts Jira wiki markup to markdown format.
 *
 * Conversions:
 * - *bold* -> **bold**
 * - _italic_ -> _italic_ (stays same)
 * - {{code}} -> `code`
 * - {code}...{code} -> ```...```
 * - {code:lang}...{code} -> ```lang...```
 * - [link|url] -> [link](url)
 * - [url] -> [url](url)
 * - !url! -> ![](url)
 * - h1. Header -> # Header
 * - h2. Header -> ## Header
 * - {quote}...{quote} -> > ...
 * - * item -> - item
 * - # item -> 1. item
 * - -strikethrough- -> ~~strikethrough~~
 * - ---- -> ---
 */
function execute(input: Input): Output {
  let text = input.input;

  const { save, restore } = stashFragments(text);
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  // A pasted template or Markdown example may itself contain inline markup.
  // Save complete blocks before interpreting any of their contents.
  text = text.replace(
    /\{code(?::([\w.+-]+))?\}(?:\r?\n)?([\s\S]*?)\{code\}/g,
    (_, language: string | undefined, body: string) => {
      let width = 3;
      for (const match of body.matchAll(/^\s*(`{3,})/gm))
        width = Math.max(width, match[1]!.length + 1);
      const fence = "`".repeat(width);
      return save(
        fence +
          (language ?? "") +
          eol +
          body +
          (body && !body.endsWith("\n") ? eol : "") +
          fence
      );
    }
  );
  text = text.replace(/\{\{([^}\r\n]+)\}\}/g, (_, body: string) => {
    let width = 1;
    for (const match of body.matchAll(/`+/g))
      width = Math.max(width, match[0].length + 1);
    const delimiter = "`".repeat(width);
    const space = body.startsWith("`") || body.endsWith("`") ? " " : "";
    return save(delimiter + space + body + space + delimiter);
  });

  // Convert a destination only once, even when its label is the same URL.
  text = text.replace(/!([^!\s|]+)!/g, (_, url: string) =>
    save("![](" + url + ")")
  );
  text = text.replace(
    /\[([^|\]\r\n]+)\|([^\]\r\n]+)\]/g,
    (_, label: string, url: string) => "[" + label + "](" + save(url) + ")"
  );
  text = text.replace(/\[(https?:\/\/[^\]\r\n]+)\](?!\()/g, (_, url: string) =>
    save("[" + url + "](" + url + ")")
  );

  // Convert blockquotes {quote}...{quote} -> > ...
  text = text.replace(
    /\{quote\}\n?([\s\S]*?)\{quote\}/g,
    (_match: string, content: string) => {
      return content
        .split("\n")
        .map((line: string) => `> ${line}`)
        .join("\n");
    }
  );

  // Convert unordered lists * item -> - item
  // Handle nested lists (**, ***, etc.)
  text = text.replace(/^(\*+)[ \t]+/gm, (_match: string, stars: string) => {
    const indentStr = "  ".repeat(stars.length - 1);
    return `${indentStr}- `;
  });

  // Numbered steps must be handled before creating Markdown headings.
  text = text.replace(
    /^(#+)[ \t]+/gm,
    (_, hashes: string) => "  ".repeat(hashes.length - 1) + "1. "
  );
  text = text.replace(
    /^h([1-6])\.[ \t]+/gm,
    (_, level: string) => "#".repeat(Number(level)) + " "
  );

  // Convert horizontal rules ---- -> ---
  text = text.replace(/^-{4,}$/gm, "---");

  // Convert strikethrough -text- -> ~~text~~
  // Be careful not to match list items or horizontal rules
  text = text.replace(
    /(?<![a-zA-Z0-9-])-([^-\n]+)-(?![a-zA-Z0-9-])/g,
    "~~$1~~"
  );

  // Convert bold *text* -> **text**
  // Be careful not to match list markers
  text = text.replace(
    /(?<![a-zA-Z0-9*])\*([^*\n]+)\*(?![a-zA-Z0-9*])/g,
    "**$1**"
  );

  // Italic _text_ stays the same in markdown

  return { output: restore(text) };
}

/**
 * Jira to Markdown tool.
 * Converts Jira wiki markup to markdown format.
 */
export const jiraToMarkdown = defineTool({
  meta: {
    id: "markdown/from-jira",
    name: "Jira to Markdown",
    description:
      "Free online Jira to Markdown converter — transform Jira wiki markup headers, bold, italic, code blocks, links, and lists to Markdown instantly in your browser. No data is stored. Supports nested lists, blockquotes, images, and strikethrough.",
    category: "markdown",
    subgroup: "Format Converters",
    tier: ToolTier.CLIENT,
    keywords: [
      "jira",
      "markdown",
      "wiki",
      "confluence",
      "convert",
      "format",
      "atlassian",
    ],
    examples: [
      {
        title: "Convert Jira markup to Markdown",
        description: "Transform Jira wiki formatting to Markdown",
        input:
          "h2. Features\n\n*Bold text* and _italic text_\n\n* Item one\n* Item two",
        output:
          "## Features\n\n**Bold text** and _italic text_\n\n- Item one\n- Item two",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
