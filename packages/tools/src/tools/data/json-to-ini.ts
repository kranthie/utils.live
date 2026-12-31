import { readConfigObject } from "./read-config-object";
import { z } from "zod";
import ini from "ini";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { JSON_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("JSON string to convert to INI"),
});

const outputSchema = z.object({
  output: z.string().describe("INI string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/** The INI writer omits empty tables. Restore these explicitly, then
 * verify that parsing the export yields the intended sections and fields.
 * Some INI spellings (e.g. '=' in a name) cannot be escaped reliably. */
function emptySections(
  value: Record<string, unknown>,
  parts: string[],
  result: string[]
): void {
  if (parts.length && Object.keys(value).length === 0) {
    const name = parts.map((part) => part.replaceAll(".", "\\.")).join(".");
    result.push("[" + ini.safe(name) + "]");
  }
  for (const [name, child] of Object.entries(value)) {
    if (child && typeof child === "object" && !Array.isArray(child)) {
      emptySections(child as Record<string, unknown>, [...parts, name], result);
    }
  }
}
function checkIni(expected: unknown, actual: unknown, path: string): void {
  if (expected === actual) return;
  if (
    expected &&
    typeof expected === "object" &&
    actual &&
    typeof actual === "object" &&
    Array.isArray(expected) === Array.isArray(actual)
  ) {
    const fields = Object.entries(expected);
    for (const [name, child] of fields) {
      const next = path + "[" + JSON.stringify(name) + "]";
      if (!Object.hasOwn(actual, name))
        throw new Error(
          "INI cannot preserve the field " +
            next +
            ". Rename it before exporting."
        );
      checkIni(child, (actual as Record<string, unknown>)[name], next);
    }
    if (fields.length === Object.keys(actual).length) return;
  }
  // A scalar is still written verbatim if an INI reader interprets the
  // literal text true, false or null as a boolean or a null.
  if (
    typeof expected === "string" &&
    (actual === null || typeof actual === "boolean") &&
    String(actual) === expected
  )
    return;
  throw new Error(
    "INI cannot preserve " +
      path +
      ". Review the name and value before exporting."
  );
}

/**
 * Converts JSON to INI format.
 */
function execute(input: Input): Output {
  try {
    const data = readConfigObject(input.input, "INI");
    let output = ini.stringify(data, { platform: "linux" });
    const empty: string[] = [];
    emptySections(data, [], empty);
    if (empty.length)
      output += (output ? "\n" : "") + empty.join("\n\n") + "\n";
    checkIni(data, ini.parse(output), "$");

    return { output };
  } catch (err) {
    throw createToolError({
      code: JSON_PARSE_ERROR,
      message: `${err instanceof Error ? err.message : "Conversion error"}`,
    });
  }
}

/**
 * JSON to INI tool.
 * Converts JSON to INI configuration format.
 */
export const jsonToIni = defineTool({
  meta: {
    id: "data/json-to-ini",
    name: "JSON to INI",
    description:
      "Free online JSON to INI converter — convert JSON objects to INI configuration format instantly in your browser. No data is stored. Maps nested JSON objects to INI sections with key-value pairs.",
    category: "data",
    tier: ToolTier.CLIENT,
    keywords: [
      "json",
      "ini",
      "convert",
      "transform",
      "config",
      "configuration",
      "settings",
    ],
    examples: [
      {
        title: "Database config object to INI section",
        description: "Convert a JSON object with sections to INI format",
        input: '{"database": {"host": "localhost", "port": "5432"}}',
        output: "[database]\nhost=localhost\nport=5432\n",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
