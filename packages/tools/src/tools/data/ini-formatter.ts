import { z } from "zod";
import ini from "ini";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { INI_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("INI string to format"),
});

const outputSchema = z.object({
  output: z.string().describe("Formatted INI string"),
});

const optionsSchema = z.object({
  normalizeValues: z
    .boolean()
    .default(false)
    .describe(
      "Reparse values and merge repeated keys. Removes comments and empty sections."
    ),
  spaceAroundEquals: z
    .boolean()
    .default(false)
    .describe("Pad assignment signs with a space on each side"),
});

type Options = z.infer<typeof optionsSchema>;
type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Formats an INI string.
 */
function execute(input: Input, options?: Options): Output {
  try {
    const padded = options?.spaceAroundEquals ?? false;
    if (options?.normalizeValues) {
      return {
        output: ini.stringify(ini.parse(input.input), { whitespace: padded }),
      };
    }

    // Layout-only formatting keeps each original assignment, including comments,
    // repeated list entries, quoted strings and extra equals signs in values.
    const lines: string[] = [];
    for (const raw of input.input.split(/\r\n?|\n/)) {
      const line = raw.trim();
      if (!line) {
        if (lines.length && lines.at(-1)) lines.push("");
      } else if (/^\[.+?\]/.test(line)) {
        if (lines.at(-1) && !/^[;#]/.test(lines.at(-1)!)) lines.push("");
        lines.push(line);
      } else if (/^[#;"]/.test(line) || !line.includes("=")) {
        lines.push(line);
      } else {
        const index = line.indexOf("=");
        lines.push(
          line.slice(0, index).trimEnd() +
            (padded ? " = " : "=") +
            line.slice(index + 1).trimStart()
        );
      }
    }
    if (lines.at(-1) === "") lines.pop();
    return { output: lines.length ? lines.join("\n") + "\n" : "" };
  } catch (err) {
    throw createToolError({
      code: INI_PARSE_ERROR,
      message: `Invalid INI: ${err instanceof Error ? err.message : "Parse error"}`,
    });
  }
}

/**
 * INI Formatter tool.
 * Formats INI configuration files.
 */
export const iniFormatter = defineTool({
  meta: {
    id: "data/ini-formatter",
    name: "INI Formatter",
    description:
      "Free online INI formatter — format and prettify INI configuration files instantly in your browser. No data is stored. Normalizes spacing between sections, aligns key-value pairs, and handles nested section groups.",
    category: "data",
    tier: ToolTier.CLIENT,
    keywords: [
      "ini",
      "format",
      "config",
      "configuration",
      "prettify",
      "settings",
      "properties",
    ],
    examples: [
      {
        title: "PostgreSQL and app config sections",
        description: "Format an INI configuration file with multiple sections",
        input: "[database]\nhost=localhost\nport=5432\n[app]\ndebug=true",
        output: "[database]\nhost=localhost\nport=5432\n\n[app]\ndebug=true\n",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
