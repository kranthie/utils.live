import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Number to check for primality"),
});

const outputSchema = z.object({
  output: z.string().describe("Primality result"),
  smallestFactor: z
    .number()
    .optional()
    .describe("Smallest prime factor of a composite input"),
});

function smallestFactor(n: number): number {
  if (n % 2 === 0) return 2;
  if (n % 3 === 0) return 3;
  for (let i = 5; i * i <= n; i += 6) {
    if (n % i === 0) return i;
    if (n % (i + 2) === 0) return i + 2;
  }
  return n;
}

export const primeChecker = defineTool({
  meta: {
    id: "math/prime-checker",
    name: "Prime Number Checker",
    description:
      "Check whether a whole number is prime. For a composite number, see its smallest prime factor and the multiplication that proves the result.",
    category: "math",
    subgroup: "Math Operations",
    tier: ToolTier.CLIENT,
    keywords: ["prime", "number", "check", "primality", "factors", "divisor"],
    examples: [
      {
        title: "A prime number",
        description: "Check if 97 is a prime number",
        input: "97",
        output: "97 is a prime number",
      },
      {
        title: "A composite number",
        description: "Find a factor of 91",
        input: "91",
        output: "91 is not a prime number. 91 = 7 × 13.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const value = input.input.trim();
    if (!/^[+-]?\d+$/.test(value)) {
      throw new Error("Enter a whole number in decimal notation.");
    }
    const n = Number(value);
    if (!Number.isSafeInteger(n)) {
      throw new Error(
        "Enter an integer between -9007199254740991 and 9007199254740991."
      );
    }
    if (n < 2) {
      return {
        output: `${n} is not a prime number. Prime numbers are integers greater than 1.`,
      };
    }
    const factor = smallestFactor(n);
    return {
      ...(factor < n ? { smallestFactor: factor } : {}),
      output:
        factor === n
          ? `${n} is a prime number`
          : `${n} is not a prime number. ${n} = ${factor} × ${n / factor}.`,
    };
  },
});
