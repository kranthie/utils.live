import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { cronErrors } from "./cron-fields";

const inputSchema = z.object({
  input: z.string().describe("Cron expression to validate"),
});

const outputSchema = z.object({
  output: z.string().describe("Validation result"),
  valid: z.boolean().describe("Whether the cron expression is valid"),
  errors: z.array(z.string()).describe("Validation errors"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const expr = input.input.trim();
  if (!expr) throw new Error("Cron expression cannot be empty");

  const fields = expr.split(/\s+/);
  const errors = cronErrors(fields, true);

  const valid = errors.length === 0;

  const lines: string[] = [];
  lines.push(`Cron: ${expr}`);
  lines.push(`Valid: ${valid ? "Yes" : "No"}`);
  if (errors.length > 0) {
    lines.push("\nErrors:");
    errors.forEach((e) => lines.push(`  - ${e}`));
  }

  return { output: lines.join("\n"), valid, errors };
}

export const cronValidator = defineTool({
  meta: {
    id: "datetime/cron-validator",
    name: "Cron Validator",
    description:
      "Free online cron validator — check cron expression syntax for errors instantly in your browser. No data is stored. Validates all five fields with range and step checks.",
    category: "datetime",
    subgroup: "Cron & Scheduling",
    tier: ToolTier.CLIENT,
    keywords: ["cron", "validate", "syntax", "check", "verify"],
    examples: [
      {
        title: "Valid Cron Expression",
        description: "Validate a correctly formed cron expression",
        input: "0 9 * * 1-5",
        output: "Cron: 0 9 * * 1-5\nValid: Yes",
      },
      {
        title: "Invalid Cron Expression",
        description: "Validate a cron expression with out-of-range values",
        input: "0 25 * * *",
        output:
          "Cron: 0 25 * * *\nValid: No\n\nErrors:\n  - Hour: value '25' out of range (must be 0-23)",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
