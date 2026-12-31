import { z } from "zod";
import { loadYaml } from "./parse-values";
import { xmlDocument } from "../xml/data-document";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("YAML string to convert to XML"),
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
 * Converts YAML to XML format.
 */
function execute(input: Input, options?: Options): Output {
  return { output: xmlDocument(loadYaml(input.input), options) };
}

/**
 * YAML to XML tool.
 * Converts YAML to XML format.
 */
export const yamlToXml = defineTool({
  meta: {
    id: "yaml/to-xml",
    name: "YAML to XML",
    description:
      "Free online YAML to XML converter — paste YAML and get XML output instantly in your browser. No data is stored. Configurable root element name, array node naming, indentation, and optional XML declaration.",
    category: "yaml",
    tier: ToolTier.CLIENT,
    keywords: [
      "yaml",
      "xml",
      "convert",
      "transform",
      "config",
      "serialization",
      "data-interchange",
    ],
    examples: [
      {
        title: "Server config to XML",
        description:
          "Convert a YAML server configuration with nested objects to XML with declaration",
        input:
          "server:\n  host: localhost\n  port: 3000\n  paths:\n    - /api\n    - /health",
        output:
          '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <server>\n    <host>localhost</host>\n    <port>3000</port>\n    <paths>/api</paths>\n    <paths>/health</paths>\n  </server>\n</root>',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
