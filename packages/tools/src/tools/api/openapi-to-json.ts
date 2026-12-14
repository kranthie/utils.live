import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("OpenAPI spec in YAML format"),
});

const outputSchema = z.object({
  output: z.string().describe("OpenAPI spec in JSON format"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

async function execute(input: Input): Promise<Output> {
  const { openapiYamlToJson } = await import("./openapi-serialization");
  return { output: openapiYamlToJson(input.input) };
}

export const openapiToJson = defineTool({
  meta: {
    id: "api/openapi-to-json",
    name: "OpenAPI YAML to JSON",
    description:
      "Free online OpenAPI YAML to JSON converter — transform OpenAPI specifications from YAML to JSON format instantly in your browser. No data is stored. Parses standard YAML syntax including nested objects, arrays, and quoted strings.",
    category: "api",
    subgroup: "OpenAPI",
    tier: ToolTier.CLIENT,
    keywords: [
      "openapi",
      "yaml",
      "json",
      "convert",
      "swagger",
      "spec",
      "transform",
      "parse",
    ],
    ui: {
      inputLanguage: "yaml",
      outputLanguage: "json",
      downloadFormat: "json",
      acceptedFileTypes: [
        ".yaml",
        ".yml",
        ".json",
        "text/*",
        "application/yaml",
        "application/json",
      ],
    },
    examples: [
      {
        title: "Convert Pet Store YAML to JSON",
        description: "Transform an OpenAPI YAML spec into JSON format",
        input:
          "openapi: 3.0.3\ninfo:\n  title: Pet Store\n  version: 1.0.0\npaths:\n  /pets:\n    get:\n      summary: List pets",
        output:
          '{\n  "openapi": "3.0.3",\n  "info": {\n    "title": "Pet Store",\n    "version": "1.0.0"\n  },\n  "paths": {\n    "/pets": {\n      "get": {\n        "summary": "List pets"\n      }\n    }\n  }\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
