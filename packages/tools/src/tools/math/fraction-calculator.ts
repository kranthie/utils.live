import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { gcd } from "./integer-arithmetic";
import { Quantity, displayDecimal } from "./decimal-input";

const inputSchema = z.object({
  input: z.string().describe("Two fractions with operator (e.g., '1/2 + 3/4')"),
});

const outputSchema = z.object({
  output: z.string().describe("Result as simplified fraction"),
});

function fraction(token: string): [bigint, bigint] {
  const match = /^([+-]?\d{1,96})(?:\s*\/\s*([+-]?\d{1,96}))?$/.exec(
    token.trim()
  );
  if (!match)
    throw new Error(
      "Use integer numerators and denominators of up to 96 digits."
    );
  const denominator = BigInt(match[2] ?? "1");
  if (!denominator) throw new Error("A denominator cannot be zero.");
  return [BigInt(match[1]!), denominator];
}

export const fractionCalculator = defineTool({
  meta: {
    id: "math/fraction-calculator",
    name: "Fraction Calculator",
    description:
      "Free online Fraction Calculator — perform fraction arithmetic instantly in your browser. No data is stored. Add, subtract, multiply, and divide fractions with automatic simplification and decimal conversion.",
    category: "math",
    subgroup: "Number Tools",
    tier: ToolTier.CLIENT,
    keywords: ["fraction", "math", "add", "subtract", "multiply", "divide"],
    examples: [
      {
        title: "Add Fractions",
        description: "Add 1/3 and 1/4 together",
        input: "1/3 + 1/4",
        output: "7/12 (0.5833333333333334)",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const text = input.input.trim();
    if (text.length > 512)
      throw new Error("Use a shorter fraction expression.");
    // A spaced slash can separate two fractions. A slash inside a fraction
    // stays attached to its numerator and denominator.
    const match =
      /^([+-]?\d+(?:\s*\/\s*[+-]?\d+)?)\s*([+\-*x×÷])\s*([+-]?\d+(?:\s*\/\s*[+-]?\d+)?)$/i.exec(
        text
      ) ?? /^(.+?)\s+(\/)\s+(.+)$/.exec(text);
    if (!match)
      throw new Error(
        "Enter two fractions with an operator, for example 1/2 + 3/4 or 1/2 ÷ 3/4."
      );
    const [n1, d1] = fraction(match[1]!);
    let op = match[2]!.toLowerCase();
    const [n2, d2] = fraction(match[3]!);

    if (op === "x" || op === "×") op = "*";
    if (op === "÷") op = "/";

    let rn: bigint, rd: bigint;
    switch (op) {
      case "+":
        rn = n1 * d2 + n2 * d1;
        rd = d1 * d2;
        break;
      case "-":
        rn = n1 * d2 - n2 * d1;
        rd = d1 * d2;
        break;
      case "*":
        rn = n1 * n2;
        rd = d1 * d2;
        break;
      case "/":
        if (n2 === 0n) throw new Error("Division by zero");
        rn = n1 * d2;
        rd = d1 * n2;
        break;
      default:
        throw new Error(`Unknown operator: ${op}`);
    }

    const divisor = gcd(rn, rd) * (rd < 0n ? -1n : 1n);
    const sn = rn / divisor;
    const sd = rd / divisor;
    const result = sd === 1n ? String(sn) : sn + "/" + sd;
    const decimal = displayDecimal(
      new Quantity(sn.toString()).div(sd.toString())
    );
    return { output: `${result} (${decimal})` };
  },
});
