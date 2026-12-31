import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { decimalList, displayDecimal, Quantity } from "./decimal-input";

const inputSchema = z.object({
  input: z
    .string()
    .describe("Coefficients a, b, c for ax² + bx + c = 0 (e.g., '1, -5, 6')"),
});

const outputSchema = z.object({
  output: z.string().describe("Solutions to the quadratic equation"),
});

export const quadraticSolver = defineTool({
  meta: {
    id: "math/quadratic-solver",
    name: "Quadratic Solver",
    description:
      "Free online Quadratic Solver — solve quadratic equations (ax² + bx + c = 0) instantly in your browser. No data is stored. Finds real and complex roots, calculates discriminant, and shows the complete solution.",
    category: "math",
    subgroup: "Math Operations",
    tier: ToolTier.CLIENT,
    keywords: ["quadratic", "equation", "solver", "roots", "polynomial"],
    examples: [
      {
        title: "Solve x^2 - 5x + 6 = 0",
        description: "Find the roots of x^2 - 5x + 6 = 0",
        input: "1, -5, 6",
        output:
          "Equation: 1x² + -5x + 6 = 0\nDiscriminant: 1\nTwo real roots:\nx₁ = 3\nx₂ = 2",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const coefficients = decimalList(input.input);
    if (coefficients.length !== 3)
      throw new Error("Enter exactly three coefficients, a, b and c.");
    // Keep both products exact through the discriminant subtraction.
    const Coefficient = Quantity.clone({ precision: 208 });
    const a = new Coefficient(coefficients[0]!);
    const b = new Coefficient(coefficients[1]!);
    const c = new Coefficient(coefficients[2]!);
    if (a.isZero())
      throw new Error("Coefficient a must be nonzero for a quadratic.");
    const discriminant = b.times(b).minus(a.times(c).times(4));

    const lines = [
      `Equation: ${a.toString()}x² + ${b.toString()}x + ${c.toString()} = 0`,
      `Discriminant: ${discriminant.toString()}`,
    ];

    const twiceA = a.times(2);
    if (discriminant.gt(0)) {
      // Compute the larger magnitude root without subtracting near equals.
      // The product of both roots is c/a, including when c is zero.
      const root = discriminant.sqrt();
      const q = b.isNegative() ? root.minus(b).div(2) : root.plus(b).div(-2);
      const large = q.div(a);
      const small = c.div(q);
      const [x1, x2] = b.isNegative() ? [large, small] : [small, large];
      lines.push(
        "Two real roots:",
        "x₁ = " + displayDecimal(x1),
        "x₂ = " + displayDecimal(x2)
      );
    } else {
      const real = displayDecimal(b.negated().div(twiceA));
      if (discriminant.isZero())
        lines.push("One repeated root:", "x = " + real);
      else {
        const imag = displayDecimal(
          discriminant.negated().sqrt().div(twiceA.abs())
        );
        lines.push(
          "Two complex roots:",
          "x₁ = " + real + " + " + imag + "i",
          "x₂ = " + real + " - " + imag + "i"
        );
      }
    }

    return { output: lines.join("\n") };
  },
});
