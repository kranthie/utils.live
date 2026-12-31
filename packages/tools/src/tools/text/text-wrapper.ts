import { z } from "zod";
import { graphemes } from "./graphemes";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to wrap"),
});

const outputSchema = z.object({
  output: z.string().describe("Wrapped text"),
  lineCount: z.number().describe("Number of lines after wrapping"),
});

const optionsSchema = z.object({
  width: z
    .number()
    .int()
    .min(10)
    .max(200)
    .default(80)
    .describe("Line width in graphemes"),
  breakWords: z.boolean().default(false).describe("Break words at boundary"),
  preserveParagraphs: z
    .boolean()
    .default(true)
    .describe("Preserve paragraph breaks"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function wrapLine(line: string, width: number, breakWords: boolean): string[] {
  const characters = graphemes(line);
  if (characters.length <= width) return [line];

  const result: string[] = [];
  let start = 0;
  while (start + width < characters.length) {
    let end = start + width;
    while (end > start && !/^\s/u.test(characters[end]!)) end--;
    if (end === start || !characters.slice(start, end).join("").trim()) {
      // A long word can exceed the target width until breaking is enabled.
      end = start + width;
      if (!breakWords) {
        while (end < characters.length && !/^\s/u.test(characters[end]!)) end++;
      }
    }
    result.push(characters.slice(start, end).join("").trimEnd());
    start = end;
    while (start < characters.length && /^\s/u.test(characters[start]!))
      start++;
  }
  if (start < characters.length)
    result.push(characters.slice(start).join("").trimEnd());
  return result;
}

/**
 * Wraps text at specified width.
 */
function execute(input: Input, options?: Options): Output {
  const width = options?.width ?? 80;
  const breakWords = options?.breakWords ?? false;
  const preserveParagraphs = options?.preserveParagraphs ?? true;

  let text = input.input.replace(/\r\n?/g, "\n");

  if (preserveParagraphs) {
    // Split by double newlines (paragraphs)
    const paragraphs = text.split(/\n(?:[ \t]*\n)+/);
    const wrappedParagraphs = paragraphs.map((para) => {
      // Join single newlines in a paragraph
      const joined = para.replace(/\n/g, " ");
      return wrapLine(joined, width, breakWords).join("\n");
    });
    text = wrappedParagraphs.join("\n\n");
  } else {
    // Process all lines
    const lines = text.split(/\n/);
    const wrapped = lines.flatMap((line) => wrapLine(line, width, breakWords));
    text = wrapped.join("\n");
  }

  return {
    output: text,
    lineCount: text.split("\n").length,
  };
}

/**
 * Text Wrapper tool.
 * Wraps text at specified width.
 */
export const textWrapper = defineTool({
  meta: {
    id: "text/wrapper",
    name: "Text Wrapper",
    description:
      "Free online text wrapper — wrap text at a specified column width instantly in your browser. No data is stored. Configurable line width (10-200), word break mode, and paragraph preservation.",
    category: "text",
    subgroup: "Transformation",
    tier: ToolTier.CLIENT,
    keywords: ["wrap", "width", "column", "line", "break"],
    examples: [
      {
        title: "Wrap a long paragraph",
        description:
          "Break a long paragraph into lines at the default 80-character width",
        input:
          "The quick brown fox jumps over the lazy dog in the beautiful garden on a sunny afternoon. The birds were singing and the flowers were blooming all around the park.",
        output:
          "The quick brown fox jumps over the lazy dog in the beautiful garden on a sunny\nafternoon. The birds were singing and the flowers were blooming all around the\npark.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
