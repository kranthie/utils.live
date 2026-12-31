import { removeComments, sourceLanguage } from "./source-language";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Code to strip comments from"),
});

const outputSchema = z.object({
  output: z.string().describe("Code with comments removed"),
  detectedFormat: z.string().describe("Language used for comment detection"),
  commentsRemoved: z.number().describe("Number of comments removed"),
});

const optionsSchema = z.object({
  language: z
    .enum(["auto", "javascript", "css", "html", "python", "sql"])
    .default("auto")
    .describe("Language for comment detection"),
  preserveJsdoc: z
    .boolean()
    .default(false)
    .describe("Preserve JSDoc comments (/** ... */)"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function execute(input: Input, options?: Options): Output {
  const raw = input.input;
  if (!raw.trim()) throw new Error("Input cannot be empty");

  const lang =
    options?.language === "auto" || !options?.language
      ? sourceLanguage(raw)
      : options.language;
  const preserveJsdoc = options?.preserveJsdoc ?? false;

  return { ...removeComments(raw, lang, preserveJsdoc), detectedFormat: lang };
}

export const commentStripper = defineTool({
  meta: {
    id: "code/comment-stripper",
    name: "Comment Stripper",
    description:
      "Free online comment stripper — remove line and block comments from JavaScript, CSS, HTML, Python, and SQL code instantly in your browser. No data is stored. Supports auto-detection and JSDoc preservation.",
    category: "code",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    keywords: ["comment", "strip", "remove", "clean", "code"],
    examples: [
      {
        title: "Strip JavaScript comments",
        description: "Remove single-line and block comments from JS code",
        input:
          "// Initialize counter\nlet count = 0;\n/* Increment\n   the counter */\ncount++;",
        output: "\nlet count = 0;\n\ncount++;",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
