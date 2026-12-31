import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { gcd, absolute } from "./integer-arithmetic";

const inputSchema = z.object({
  input: z
    .string()
    .describe("Two or more numbers separated by commas or spaces"),
});

const outputSchema = z.object({
  output: z.string().describe("GCD and LCM results"),
  gcdValue: z.string(),
  lcmValue: z.string(),
  count: z.number(),
  pairs: z.array(
    z.object({
      left: z.string(),
      right: z.string(),
      result: z.string(),
      divisions: z.array(z.string()),
    })
  ),
});

export const gcdLcmCalculator = defineTool({
  meta: {
    id: "math/gcd-lcm-calculator",
    name: "GCD & LCM Calculator",
    description:
      "Free online GCD & LCM Calculator — calculate the greatest common divisor and least common multiple instantly in your browser. No data is stored. Supports two or more numbers with step-by-step results.",
    category: "math",
    subgroup: "Math Operations",
    tier: ToolTier.CLIENT,
    keywords: ["gcd", "lcm", "greatest", "common", "divisor", "multiple"],
    examples: [
      {
        title: "GCD and LCM of Two Numbers",
        description: "Find GCD and LCM of 12 and 18",
        input: "12, 18",
        output: "GCD(12, 18) = 6\nLCM(12, 18) = 36",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const text = input.input.trim();
    if (/^,|,$|,\s*,/.test(text)) throw new Error("A list value is missing.");
    const tokens = text.split(/[\s,]+/);
    if (
      tokens.length < 2 ||
      tokens.some(
        (n) => !/^[-+]?\d{1,16}$/.test(n) || !Number.isSafeInteger(Number(n))
      )
    )
      throw new Error(
        "Provide at least two whole numbers within the safe integer range."
      );
    const ints = tokens.map((n) => BigInt(n));
    const pairs: z.infer<typeof outputSchema>["pairs"] = [];
    let g = absolute(ints[0]!);
    for (let i = 1; i < ints.length; i++) {
      const n = absolute(ints[i]!);
      if (pairs.length === 8) {
        g = gcd(g, n);
        if (g === 1n) break;
        continue;
      }
      let [a, b] = g >= n ? [g, n] : [n, g];
      const divisions: string[] = [];
      while (b) {
        const r = a % b;
        divisions.push(
          String(a) +
            " = " +
            String(a / b) +
            " × " +
            String(b) +
            " + " +
            String(r)
        );
        a = b;
        b = r;
      }
      pairs.push({
        left: String(g),
        right: String(n),
        result: String(a),
        divisions,
      });
      g = a;
    }
    // A zero anywhere determines the final LCM, even after a long prefix.
    let l = ints.includes(0n) ? 0n : 1n;
    if (l)
      for (const n of ints) {
        l = absolute(l * n) / gcd(l, n);
        if (l.toString().length > 4096)
          throw new Error(
            "The least common multiple exceeds 4,096 digits. Shorten the list."
          );
      }
    return {
      count: ints.length,
      gcdValue: String(g),
      lcmValue: String(l),
      pairs,
      output: `GCD(${ints.join(", ")}) = ${g}\nLCM(${ints.join(", ")}) = ${l}`,
    };
  },
});
