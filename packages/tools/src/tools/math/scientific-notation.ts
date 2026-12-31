import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { readDecimal } from "./decimal-input";
import { createToolError } from "../../core/errors";
import { EXEC_FAILED } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("Number in standard or scientific notation"),
});

const outputSchema = z.object({
  output: z.string().describe("Converted number"),
});

const optionsSchema = z.object({
  mode: z
    .enum(["auto", "to-scientific", "to-standard"])
    .default("auto")
    .describe(
      "Conversion mode: auto-detect, to scientific, or to standard notation"
    ),
  precision: z
    .number()
    .int()
    .min(1)
    .max(20)
    .default(6)
    .describe("Number of significant digits in scientific notation"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function isScientificNotation(str: string): boolean {
  return /[eE]/.test(str);
}

function execute(input: Input, options?: Options): Output {
  const mode = options?.mode ?? "auto";
  const precision = options?.precision ?? 6;

  try {
    const trimmed = input.input.trim();
    if (!trimmed) {
      throw new Error("Input cannot be empty");
    }

    let actualMode = mode;
    if (actualMode === "auto") {
      actualMode = isScientificNotation(trimmed)
        ? "to-standard"
        : "to-scientific";
    }

    const value = readDecimal(trimmed, 10000);
    if (actualMode === "to-scientific")
      return {
        output: value.isZero() ? "0e+0" : value.toExponential(precision - 1),
      };
    return { output: value.toFixed() };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Conversion failed";
    throw createToolError({
      code: EXEC_FAILED,
      message: `Scientific notation conversion failed: ${msg}`,
    });
  }
}

export const scientificNotation = defineTool({
  meta: {
    id: "math/scientific-notation",
    name: "Scientific Notation",
    description:
      "Free online Scientific Notation Converter — convert between standard and scientific notation instantly in your browser. No data is stored. Auto-detects input format with configurable precision up to 20 significant digits.",
    category: "math",
    subgroup: "Number Formats",
    tier: ToolTier.CLIENT,
    keywords: ["scientific", "notation", "exponent", "number", "convert"],
    examples: [
      {
        title: "To Scientific Notation",
        description: "Convert Avogadro's number to scientific notation",
        input: "602214076000000000000000",
        output: "6.02214e+23",
      },
      {
        title: "From Scientific Notation",
        description: "Convert scientific notation to standard form",
        input: "3.14e4",
        output: "31400",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
