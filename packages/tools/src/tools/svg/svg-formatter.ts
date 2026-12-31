import { svgSource, svgTokens } from "./svg-source";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("SVG source code to format"),
});

const optionsSchema = z.object({
  indent: z
    .number()
    .int()
    .min(1)
    .max(8)
    .default(2)
    .describe("Indentation size"),
  indentChar: z
    .enum(["space", "tab"])
    .default("space")
    .describe("Indentation character"),
});

const outputSchema = z.object({
  output: z.string().describe("Formatted SVG source"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function execute(input: Input, options?: Options): Output {
  const { svg } = svgSource(input.input);
  const indent =
    options?.indentChar === "tab" ? "\t" : " ".repeat(options?.indent ?? 2);
  let output = "";
  for (const token of svgTokens(svg)) {
    // Whitespace inside a label, its spans, CDATA and style blocks is data.
    if (token.preserve || (token.kind === "text" && token.raw.trim())) {
      output += token.raw;
    } else if (token.kind !== "text") {
      if (output.length + token.depth * indent.length > 32 * 1024 * 1024) {
        throw new Error(
          "The indented SVG would be too large. Reduce the nesting or indentation."
        );
      }
      if (output) output += "\n";
      output += indent.repeat(token.depth) + token.raw;
    }
  }
  return { output };
}

export const svgFormatter = defineTool({
  meta: {
    id: "svg/svg-formatter",
    name: "SVG Formatter",
    description:
      "Free online SVG formatter — pretty-print and indent SVG source code instantly in your browser. No data is stored. Supports configurable indentation size and tabs or spaces.",
    category: "svg",
    subgroup: "SVG Operations",
    tier: ToolTier.CLIENT,
    keywords: [
      "svg",
      "format",
      "pretty",
      "print",
      "indent",
      "prettify",
      "beautify",
      "readable",
      "xml",
    ],
    examples: [
      {
        title: "Pretty-print minified SVG circle",
        description: "Pretty-print a minified SVG with proper indentation",
        input:
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="#FF6B6B"/></svg>',
        output:
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">\n  <circle cx="50" cy="50" r="40" fill="#FF6B6B"/>\n</svg>',
      },
    ],
    ui: {
      inputLanguage: "xml",
      outputLanguage: "xml",
    },
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
