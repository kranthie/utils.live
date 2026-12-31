import { parseJavaScript, walkJavaScript } from "./javascript-source";
import { eraseTypes } from "./typescript-source";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("JavaScript/TypeScript code to analyze"),
});

const outputSchema = z.object({
  output: z.string().describe("Complexity analysis report"),
  totalComplexity: z.number().describe("Total cyclomatic complexity"),
  functions: z
    .array(
      z.object({
        name: z.string(),
        complexity: z.number(),
        line: z.number(),
      })
    )
    .describe("Per-function complexity"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const raw = input.input;
  if (!raw.trim()) throw new Error("Input cannot be empty");

  const { program } = parseJavaScript(eraseTypes(raw));
  const functions: Output["functions"] = [];
  const global = { complexity: 1 };
  const decisions = new Set([
    "IfStatement",
    "ConditionalExpression",
    "ForStatement",
    "ForInStatement",
    "ForOfStatement",
    "WhileStatement",
    "DoWhileStatement",
    "CatchClause",
    "LogicalExpression",
  ]);
  walkJavaScript(program, global, (node, parent, scope) => {
    if (
      node.type === "FunctionDeclaration" ||
      node.type === "FunctionExpression" ||
      node.type === "ArrowFunctionExpression"
    ) {
      const key =
        parent?.type === "VariableDeclarator"
          ? parent.id
          : parent?.type === "MethodDefinition" || parent?.type === "Property"
            ? parent.key
            : undefined;
      const name =
        node.id?.name ?? (key?.type === "Identifier" ? key.name : "anonymous");
      const fn = { name, complexity: 1, line: node.loc?.start.line ?? 1 };
      functions.push(fn);
      return fn;
    }
    if (decisions.has(node.type) || (node.type === "SwitchCase" && node.test))
      scope.complexity++;
    return scope;
  });
  const globalComplexity = global.complexity;
  const totalComplexity =
    functions.reduce((sum, f) => sum + f.complexity, 0) + globalComplexity;

  // Build report
  const report: string[] = [];
  report.push(`Cyclomatic Complexity Analysis`);
  report.push(`Total: ${totalComplexity}`);
  report.push(`Global scope: ${globalComplexity}`);
  report.push(`Functions: ${functions.length}`);
  report.push("");

  if (functions.length > 0) {
    report.push("Per-function breakdown:");
    const sorted = [...functions].sort((a, b) => b.complexity - a.complexity);
    for (const func of sorted) {
      const risk =
        func.complexity > 10
          ? " [HIGH]"
          : func.complexity > 5
            ? " [MODERATE]"
            : "";
      report.push(
        `  ${func.name} (line ${func.line}): ${func.complexity}${risk}`
      );
    }
  }

  report.push("");
  report.push("Legend: 1-5 = simple, 6-10 = moderate, 11+ = complex");

  return {
    output: report.join("\n"),
    totalComplexity,
    functions: functions.map((f) => ({
      name: f.name,
      complexity: f.complexity,
      line: f.line,
    })),
  };
}

export const codeComplexity = defineTool({
  meta: {
    id: "code/code-complexity",
    name: "Code Complexity Analyzer",
    description:
      "Free online code complexity analyzer — calculate cyclomatic complexity for JavaScript and TypeScript functions instantly in your browser. No data is stored. Reports per-function breakdown with risk levels (simple, moderate, complex).",
    category: "code",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    keywords: ["complexity", "cyclomatic", "analyze", "javascript", "quality"],
    examples: [
      {
        title: "Analyze function complexity",
        description: "Calculate cyclomatic complexity of JavaScript functions",
        input:
          "function validate(x) {\n  if (x > 0 && x < 100) {\n    return true;\n  } else if (x === 0) {\n    return null;\n  }\n  return false;\n}",
        output:
          "Cyclomatic Complexity Analysis\nTotal: 5\nGlobal scope: 1\nFunctions: 1\n\nPer-function breakdown:\n  validate (line 1): 4\n\nLegend: 1-5 = simple, 6-10 = moderate, 11+ = complex",
      },
    ],
    ui: { inputLanguage: "javascript" },
  },
  inputSchema,
  outputSchema,
  execute,
});
