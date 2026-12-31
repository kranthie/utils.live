import { readEnv } from "./dotenv-source";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe(".env file content to parse"),
});

const optionsSchema = z.object({
  maskValues: z
    .boolean()
    .default(false)
    .describe("Hide nonempty values in the JSON result"),
});

const outputSchema = z.object({
  output: z.string().describe("Parsed environment variables in JSON format"),
});

function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  const text = input.input.trim();
  if (!text) throw new Error("Input cannot be empty");

  const { entries, comments, errors } = readEnv(input.input);
  const vars = Object.create(null) as Record<string, string>;
  const warnings = [...errors];
  for (const entry of entries) {
    if (Object.hasOwn(vars, entry.key))
      warnings.push(
        "Line " +
          entry.line +
          ": Duplicate key " +
          entry.key +
          ". The last value wins."
      );
    vars[entry.key] =
      options?.maskValues && entry.value ? "[hidden]" : entry.value;
  }

  const result = {
    variables: vars,
    count: Object.keys(vars).length,
    comments,
    keys: Object.keys(vars),
    ...(warnings.length ? { warnings } : {}),
  };

  return { output: JSON.stringify(result, null, 2) };
}

export const envParser = defineTool({
  meta: {
    id: "code/env-parser",
    name: ".env Parser",
    description:
      "Free online .env file parser — parse dotenv files into structured JSON with variable names, values, key count, and comment count instantly in your browser. No data is stored. Handles quoted values and inline comments.",
    category: "code",
    subgroup: "Env Files",
    tier: ToolTier.CLIENT,
    keywords: ["env", "environment", "parse", "dotenv", "config"],
    examples: [
      {
        title: "Parse .env file",
        description: "Extract environment variables into structured JSON",
        input: '# Database\nDB_HOST=localhost\nDB_PORT=5432\nDB_NAME="myapp"',
        output:
          '{\n  "variables": {\n    "DB_HOST": "localhost",\n    "DB_PORT": "5432",\n    "DB_NAME": "myapp"\n  },\n  "count": 3,\n  "comments": 1,\n  "keys": [\n    "DB_HOST",\n    "DB_PORT",\n    "DB_NAME"\n  ]\n}',
      },
    ],
    ui: { outputLanguage: "json" },
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
