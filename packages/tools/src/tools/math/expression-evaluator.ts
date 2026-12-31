import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { evaluateExpression } from "./math-expression";
import { displayDecimal } from "./decimal-input";

const inputSchema = z.object({
  input: z.string().describe("Math expression to evaluate (e.g., '2 + 3 * 4')"),
});

const outputSchema = z.object({
  output: z.string().describe("Evaluation result"),
});

export const expressionEvaluator = defineTool({
  meta: {
    id: "math/expression-evaluator",
    name: "Expression Evaluator",
    description:
      "Free online Expression Evaluator — evaluate math expressions instantly in your browser. No data is stored. Supports addition, subtraction, multiplication, division, exponentiation, modulus, and parentheses.",
    category: "math",
    subgroup: "Math Operations",
    tier: ToolTier.CLIENT,
    keywords: ["expression", "evaluate", "calculator", "math", "arithmetic"],
    examples: [
      {
        title: "Arithmetic Expression",
        description: "Evaluate a compound arithmetic expression",
        input: "(2 + 3) * 4 - 6 / 2",
        output: "17",
      },
      {
        title: "Exponentiation",
        description: "Evaluate an expression with powers",
        input: "2 ^ 10",
        output: "1024",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    return { output: displayDecimal(evaluateExpression(input.input)) };
  },
});
