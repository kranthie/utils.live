import { z } from "zod";
import { ToolExecutionError } from "../../types/error";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { checkXml } from "./source-layout";

const inputSchema = z.object({
  input: z.string().describe("XML string to validate"),
});

const outputSchema = z.object({
  valid: z.boolean().describe("Whether the XML is valid"),
  error: z.string().optional().describe("Error message if invalid"),
  line: z.number().optional().describe("Error line number if available"),
  column: z.number().optional().describe("Error column number if available"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Validates an XML string.
 */
function execute(input: Input): Output {
  try {
    checkXml(input.input);
    return { valid: true };
  } catch (err) {
    if (err instanceof ToolExecutionError)
      return {
        valid: false,
        error: err.message.replace(/^Invalid XML: /, ""),
        line: err.line,
        column: err.column,
      };
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid XML",
    };
  }
}

/**
 * XML Validator tool.
 * Validates XML syntax.
 */
export const xmlValidator = defineTool({
  meta: {
    id: "xml/validator",
    name: "XML Validator",
    description:
      "Free online XML validator — check XML documents for syntax errors instantly in your browser. No data is stored. Reports error location with line and column numbers for mismatched tags, unclosed elements, and malformed content.",
    category: "xml",
    tier: ToolTier.CLIENT,
    keywords: [
      "xml",
      "validate",
      "syntax",
      "check",
      "lint",
      "well-formed",
      "error",
      "parse",
    ],
    examples: [
      {
        title: "Valid book catalog XML",
        description: "Validate a well-formed XML document with attributes",
        input:
          '<?xml version="1.0" encoding="UTF-8"?>\n<catalog>\n  <book id="1">\n    <title>Clean Code</title>\n    <author>Robert C. Martin</author>\n    <year>2008</year>\n  </book>\n  <book id="2">\n    <title>The Pragmatic Programmer</title>\n    <author>David Thomas</author>\n    <year>1999</year>\n  </book>\n</catalog>',
        output: '{\n  "valid": true\n}',
      },
      {
        title: "Detect unclosed element tag",
        description:
          "Catch a missing closing tag with line and column error position",
        input: "<root>\n  <item>unclosed\n  <other>text</other>\n</root>",
        output:
          '{\n  "valid": false,\n  "error": "Expected closing tag \'item\' (opened in line 2, col 3) instead of closing tag \'root\'.",\n  "line": 4,\n  "column": 1\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
