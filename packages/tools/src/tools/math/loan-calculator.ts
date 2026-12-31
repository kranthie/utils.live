import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { Quantity } from "./decimal-input";

const inputSchema = z.object({
  principal: z.number().min(0).default(100000).describe("Loan amount"),
  annualRate: z
    .number()
    .min(0)
    .max(100)
    .default(5)
    .describe("Annual interest rate (%)"),
  years: z.number().min(1).max(50).default(30).describe("Loan term in years"),
});

const outputSchema = z.object({
  output: z.string().describe("Loan payment breakdown"),
});

export const loanCalculator = defineTool({
  meta: {
    id: "math/loan-calculator",
    name: "Loan Calculator",
    description:
      "Free online Loan Calculator — calculate monthly loan payments instantly in your browser. No data is stored. Enter principal, interest rate, and term to see monthly payment, total payment, and total interest.",
    category: "math",
    subgroup: "Number Tools",
    tier: ToolTier.CLIENT,
    keywords: [
      "loan",
      "mortgage",
      "payment",
      "monthly",
      "interest",
      "amortization",
    ],
    examples: [
      {
        title: "30-Year Mortgage",
        description:
          "Calculate monthly payments on a $300,000 mortgage at 6.5%",
        input: { principal: 300000, annualRate: 6.5, years: 30 },
        output:
          "Loan Amount: $300000.00\nAnnual Rate: 6.50%\nTerm: 30 years (360 months)\n\nMonthly Payment: $1896.20\nTotal Payment: $682633.47\nTotal Interest: $382633.47",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const P = new Quantity(input.principal).toDecimalPlaces(2);
    const r = new Quantity(input.annualRate).div(1200);
    const n = new Quantity(input.years).times(12);
    if (!n.isInteger())
      throw new Error("Enter a term that spans a whole number of months.");
    const growth = r.plus(1).pow(n);
    if (!r.isZero() && growth.eq(1))
      throw new Error("The rate is too small for this calculation.");
    const monthlyPayment = r.isZero()
      ? P.div(n)
      : P.times(r).times(growth).div(growth.minus(1));
    const totalPayment = monthlyPayment.times(n).toDecimalPlaces(2);
    const totalInterest = totalPayment.minus(P);
    const lines = [
      `Loan Amount: $${P.toFixed(2)}`,
      `Annual Rate: ${(input.annualRate ?? 5).toFixed(2)}%`,
      `Term: ${input.years ?? 30} years (${n.toString()} months)`,
      ``,
      `Monthly Payment: $${monthlyPayment.toFixed(2)}`,
      `Total Payment: $${totalPayment.toFixed(2)}`,
      `Total Interest: $${totalInterest.toFixed(2)}`,
    ];
    return { output: lines.join("\n") };
  },
});
