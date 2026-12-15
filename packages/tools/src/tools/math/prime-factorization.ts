import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Number to factorize"),
});

const outputSchema = z.object({
  output: z.string().describe("Prime factorization"),
  factors: z
    .array(z.number().int())
    .describe("Prime factors with multiplicity"),
});

async function factorize(n: number, signal?: AbortSignal): Promise<number[]> {
  const factors: number[] = [];
  while (n % 2 === 0) {
    factors.push(2);
    n /= 2;
  }
  const batchSize = 131072;
  for (let start = 3; start * start <= n; start += 2 * batchSize) {
    signal?.throwIfAborted();
    const end = Math.min(start + 2 * batchSize - 2, Math.floor(Math.sqrt(n)));
    for (let d = start; d <= end && d * d <= n; d += 2) {
      while (n % d === 0) {
        factors.push(d);
        n /= d;
      }
    }
    if ((start + 2 * batchSize) ** 2 <= n) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }
  if (n > 1) factors.push(n);
  return factors;
}

export const primeFactorization = defineTool({
  meta: {
    id: "math/prime-factorization",
    name: "Prime Factorization",
    description:
      "Find prime factors and exponents, explore an interactive factor tree, and follow the division steps for a whole number in your browser.",
    category: "math",
    subgroup: "Math Operations",
    tier: ToolTier.CLIENT,
    keywords: ["prime", "factorization", "factors", "decompose", "divisor"],
    examples: [
      {
        title: "Factorize 360",
        description: "Find the prime factorization of 360",
        input: "360",
        output:
          "360 = 2^3 × 3^2 × 5\n\n360 ÷ 2 = 180\n180 ÷ 2 = 90\n90 ÷ 2 = 45\n45 ÷ 3 = 15\n15 ÷ 3 = 5\n5 ÷ 5 = 1",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: async (input, _options, signal) => {
    const text = input.input.trim();
    const n = Number(text);
    if (!/^\+?\d+$/.test(text) || !Number.isSafeInteger(n) || n < 2) {
      throw new Error("Enter a whole number from 2 to 9007199254740991.");
    }
    signal?.throwIfAborted();
    const factors = await factorize(n, signal);
    const grouped = factors.reduce<Record<number, number>>((acc, f) => {
      acc[f] = (acc[f] || 0) + 1;
      return acc;
    }, {});
    const parts = Object.entries(grouped).map(([base, exp]) =>
      exp === 1 ? base : `${base}^${exp}`
    );
    const equation = `${n} = ${parts.join(" × ")}`;
    let dividend = n;
    const steps = factors.map((factor) => {
      const quotient = dividend / factor;
      const step = `${dividend} ÷ ${factor} = ${quotient}`;
      dividend = quotient;
      return step;
    });
    return { output: [equation, "", ...steps].join("\n"), factors };
  },
});
