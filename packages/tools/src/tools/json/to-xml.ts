import { z } from "zod";
import type { Node } from "jsonc-parser";
import { parseSourceTree } from "./parse-source-tree";
import { xmlDocument } from "../xml/data-document";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { INPUT_INVALID_FORMAT } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("JSON string to convert to XML"),
});

const outputSchema = z.object({
  output: z.string().describe("XML string"),
});

const optionsSchema = z.object({
  rootName: z.string().default("root").describe("Name of the root element"),
  arrayNodeName: z.string().default("item").describe("Name for array items"),
  indent: z.string().default("  ").describe("Indentation string"),
  declaration: z.boolean().default(true).describe("Include XML declaration"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Converts JSON to XML format.
 */
function execute(input: Input, options?: Options): Output {
  const root = parseSourceTree(input.input, 100_000);
  // XML stores text. Keep the original spelling of numbers, including
  // large IDs, trailing decimal zeros, signed zero and exponent notation.
  function read(node: Node): unknown {
    if (node.type === "array") return (node.children ?? []).map(read);
    if (node.type === "object") {
      const names = new Set<string>();
      return Object.fromEntries(
        (node.children ?? []).map((member) => {
          const [name, value] = member.children!;
          const key = name!.value as string;
          if (names.has(key))
            throw createToolError({
              code: INPUT_INVALID_FORMAT,
              message:
                "Rename duplicate member " +
                JSON.stringify(key) +
                " before exporting XML.",
            });
          names.add(key);
          return [key, read(value!)];
        })
      );
    }
    if (node.type === "number")
      return input.input.slice(node.offset, node.offset + node.length);
    return node.value as unknown;
  }
  return { output: xmlDocument(read(root), options) };
}

/**
 * JSON to XML tool.
 * Converts JSON to XML format.
 */
export const jsonToXml = defineTool({
  meta: {
    id: "json/to-xml",
    name: "JSON to XML",
    description:
      "Free online JSON to XML converter — convert JSON objects to XML format instantly in your browser. No data is stored. Configurable root element name, array node name, and XML declaration.",
    category: "json",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["json", "xml", "convert", "transform"],
    examples: [
      {
        title: "Simple Object",
        description: "Convert a JSON object to XML with a root element",
        input: '{"name": "Alice", "age": 30}',
        output:
          '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <name>Alice</name>\n  <age>30</age>\n</root>',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
