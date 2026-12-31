import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to extract numbers from"),
});

const outputSchema = z.object({
  numbers: z.array(z.number()).describe("Extracted numbers"),
  integers: z.array(z.number()).describe("Integer values"),
  floats: z.array(z.number()).describe("Decimal values"),
  count: z.number().describe("Number count"),
  sum: z.number().describe("Sum of all numbers"),
  average: z.number().describe("Average of numbers"),
  min: z.number().optional().describe("Minimum value"),
  max: z.number().optional().describe("Maximum value"),
});

const optionsSchema = z.object({
  includeNegative: z
    .boolean()
    .default(true)
    .describe("Include negative numbers"),
  includeDecimals: z
    .boolean()
    .default(true)
    .describe("Include decimal numbers"),
  includePercentages: z
    .boolean()
    .default(false)
    .describe("Convert percentages to decimals"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Extracts numbers from text.
 */
function execute(input: Input, options?: Options): Output {
  const includeNegative = options?.includeNegative ?? true;
  const includeDecimals = options?.includeDecimals ?? true;
  const includePercentages = options?.includePercentages ?? false;

  const text = input.input;
  const numbers: number[] = [];
  const integers: number[] = [];
  const floats: number[] = [];

  // Parse one token at a time. Optional filters must not turn -5 into 5
  // or introduce a second value when converting a percentage.
  const pattern = /-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?(?:[ \t]*%)?/g;
  let min: number | undefined,
    max: number | undefined,
    sum = 0;
  for (const match of text.matchAll(pattern)) {
    const token = match[0];
    if (!includeNegative && token.startsWith("-")) continue;
    const numeric = token.replace(/[ \t]*%$/, "");
    const [coefficient = "", exponent = "0"] = numeric.split(/[eE]/);
    // Shift the decimal point before converting to a number. An extra floating
    // point division can make e.g. 9.95% appear as 0.09949999999999999.
    const value = Number(
      includePercentages && token.endsWith("%")
        ? coefficient + "e" + (Number(exponent) - 2)
        : numeric
    );
    if (!Number.isFinite(value) || (value === 0 && /[1-9]/.test(coefficient)))
      throw new Error("A number is outside the supported range.");
    if (Number.isInteger(value) && !Number.isSafeInteger(value))
      throw new Error(
        "An integer exceeds the safe range. Keep long identifiers as text."
      );
    if (!includeDecimals && !Number.isInteger(value)) continue;
    numbers.push(value);
    if (Number.isInteger(value)) integers.push(value);
    else floats.push(value);
    min = min === undefined ? value : Math.min(min, value);
    max = max === undefined ? value : Math.max(max, value);
    sum += value;
    if (Math.abs(sum) > Number.MAX_SAFE_INTEGER)
      throw new Error("The running sum exceeds the safe integer range.");
  }

  const count = numbers.length;
  const average = count > 0 ? sum / count : 0;

  return {
    numbers,
    integers,
    floats,
    count,
    sum: Number(sum.toFixed(3)),
    average: Number(average.toFixed(3)),
    min,
    max,
  };
}

/**
 * Number Extractor tool.
 * Extracts all numbers from text.
 */
export const numberExtractor = defineTool({
  meta: {
    id: "text/number-extractor",
    name: "Number Extractor",
    description:
      "Free online number extractor — find and extract all numeric values from text instantly in your browser. No data is stored. Supports integers, decimals, negatives, and percentages with sum, average, min, and max.",
    category: "text",
    subgroup: "Extraction",
    tier: ToolTier.CLIENT,
    keywords: ["number", "extract", "digit", "integer", "decimal"],
    examples: [
      {
        title: "Extract numbers from text",
        description: "Pull out all numeric values from a sentence",
        input: "The server has 16 cores, 64GB RAM, and costs $12.50/hour.",
        output:
          '{\n  "numbers": [\n    16,\n    64,\n    12.5\n  ],\n  "integers": [\n    16,\n    64\n  ],\n  "floats": [\n    12.5\n  ],\n  "count": 3,\n  "sum": 92.5,\n  "average": 30.833,\n  "min": 12.5,\n  "max": 64\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
