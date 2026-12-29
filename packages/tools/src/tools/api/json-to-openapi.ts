import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("OpenAPI spec in JSON format"),
});

const outputSchema = z.object({
  output: z.string().describe("OpenAPI spec in YAML format"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

async function execute(input: Input): Promise<Output> {
  const { openapiJsonToYaml } = await import("./openapi-serialization");
  return { output: openapiJsonToYaml(input.input) };
}

export const jsonToOpenapi = defineTool({
  meta: {
    id: "api/json-to-openapi",
    name: "JSON to OpenAPI YAML",
    description:
      "Free online OpenAPI JSON to YAML converter — transform OpenAPI specifications from JSON to YAML format instantly in your browser. No data is stored. Preserves paths, schemas, responses, and all OpenAPI 3.x structures.",
    category: "api",
    subgroup: "OpenAPI",
    tier: ToolTier.CLIENT,
    keywords: [
      "openapi",
      "json",
      "yaml",
      "convert",
      "swagger",
      "spec",
      "api",
      "transform",
    ],
    ui: {
      inputLanguage: "json",
      outputLanguage: "yaml",
      downloadFormat: "yaml",
      acceptedFileTypes: [".json", "text/*", "application/json"],
    },
    examples: [
      {
        title: "Convert Users API Spec to YAML",
        description: "Transform an OpenAPI 3.0 JSON spec into YAML format",
        input:
          '{"openapi":"3.0.3","info":{"title":"Users API","version":"1.0.0"},"paths":{"/users":{"get":{"summary":"List users","responses":{"200":{"description":"OK"}}}}}}',
        output:
          'openapi: 3.0.3\ninfo:\n  title: Users API\n  version: 1.0.0\npaths:\n  /users:\n    get:\n      summary: List users\n      responses:\n        "200":\n          description: OK\n',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
