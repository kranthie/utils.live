import type { Identifier } from "acorn";
import { parseJavaScript, walkJavaScript } from "./javascript-source";
import { eraseTypes } from "./typescript-source";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z
    .string()
    .describe("JavaScript/TypeScript code to analyze for dead code"),
});

const outputSchema = z.object({
  output: z.string().describe("Dead code analysis report"),
  unusedVariables: z.array(z.string()).describe("Potentially unused variables"),
  unusedFunctions: z.array(z.string()).describe("Potentially unused functions"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const raw = input.input;
  if (!raw.trim()) throw new Error("Input cannot be empty");

  const { program } = parseJavaScript(eraseTypes(raw));
  interface Binding {
    name: string;
    line: number;
    used: boolean;
    callable: boolean;
  }
  interface Scope {
    bindings: Map<string, Binding | null>;
    parent?: Scope;
    functionScope: boolean;
  }
  const root: Scope = { bindings: new Map(), functionScope: true };
  const declarations: Binding[] = [];
  const names = new Set<Identifier>();
  const references: { scope: Scope; name: string }[] = [];
  function declare(
    scope: Scope,
    id: Identifier,
    callable: boolean,
    exported = false
  ): void {
    names.add(id);
    const binding = {
      name: id.name,
      line: id.loc?.start.line ?? 1,
      used: exported,
      callable,
    };
    scope.bindings.set(id.name, binding);
    declarations.push(binding);
  }
  walkJavaScript(program, root, (node, parent, scope) => {
    const exported =
      parent?.type === "ExportNamedDeclaration" ||
      parent?.type === "ExportDefaultDeclaration";
    if (
      node.type === "FunctionDeclaration" ||
      node.type === "FunctionExpression" ||
      node.type === "ArrowFunctionExpression"
    ) {
      if (node.type === "FunctionDeclaration" && node.id)
        declare(scope, node.id, true, exported);
      const inner: Scope = {
        bindings: new Map(),
        parent: scope,
        functionScope: true,
      };
      if (node.type === "FunctionExpression" && node.id)
        inner.bindings.set(node.id.name, null);
      for (const param of node.params) {
        const target =
          param.type === "AssignmentPattern"
            ? param.left
            : param.type === "RestElement"
              ? param.argument
              : param;
        if (target.type === "Identifier") inner.bindings.set(target.name, null);
      }
      return inner;
    }
    if (
      node.type === "BlockStatement" ||
      node.type === "ForStatement" ||
      node.type === "ForOfStatement" ||
      node.type === "ForInStatement" ||
      node.type === "CatchClause"
    ) {
      const inner: Scope = {
        bindings: new Map(),
        parent: scope,
        functionScope: false,
      };
      if (node.type === "CatchClause" && node.param?.type === "Identifier")
        inner.bindings.set(node.param.name, null);
      return inner;
    }
    if (node.type === "VariableDeclaration") {
      let owner = scope;
      if (node.kind === "var")
        while (!owner.functionScope && owner.parent) owner = owner.parent;
      for (const d of node.declarations) {
        if (d.id.type === "Identifier")
          declare(
            owner,
            d.id,
            d.init?.type === "ArrowFunctionExpression" ||
              d.init?.type === "FunctionExpression",
            exported
          );
      }
    }
    if (node.type === "Identifier" && parent && !names.has(node)) {
      if (
        ("id" in parent && parent.id === node) ||
        (parent.type === "MemberExpression" &&
          !parent.computed &&
          parent.property === node) ||
        (parent.type === "Property" &&
          !parent.computed &&
          !parent.shorthand &&
          parent.key === node) ||
        (parent.type === "MethodDefinition" &&
          !parent.computed &&
          parent.key === node) ||
        (parent.type === "ExportSpecifier" &&
          parent.exported === node &&
          parent.local !== node)
      )
        return scope;
      references.push({ scope, name: node.name });
    }
    return scope;
  });
  // Resolve after collecting all bindings so forward references count too.
  for (const { scope, name } of references) {
    let owner: Scope | undefined = scope;
    while (owner && !owner.bindings.has(name)) owner = owner.parent;
    const match = owner?.bindings.get(name);
    if (match) match.used = true;
  }
  function unused(callable: boolean): string[] {
    return declarations
      .filter((d) => !d.used && d.callable === callable)
      .map((d) => d.name + " (line " + d.line + ")");
  }
  const unusedVariables = unused(false);
  const unusedFunctions = unused(true);
  const report: string[] = [];
  report.push("Dead Code Analysis (Simple Static Check)");
  report.push("=========================================");
  report.push("");

  if (unusedVariables.length === 0 && unusedFunctions.length === 0) {
    report.push("No potentially unused code detected.");
  }

  if (unusedVariables.length > 0) {
    report.push(`Potentially unused variables (${unusedVariables.length}):`);
    for (const v of unusedVariables) {
      report.push(`  - ${v}`);
    }
    report.push("");
  }

  if (unusedFunctions.length > 0) {
    report.push(`Potentially unused functions (${unusedFunctions.length}):`);
    for (const f of unusedFunctions) {
      report.push(`  - ${f}`);
    }
    report.push("");
  }

  report.push("Note: This is a basic static analysis. Dynamic usage,");
  report.push("exports, and indirect references may not be detected.");

  return {
    output: report.join("\n"),
    unusedVariables: unusedVariables.map((v) => v.split(" (")[0]!),
    unusedFunctions: unusedFunctions.map((f) => f.split(" (")[0]!),
  };
}

export const deadCodeFinder = defineTool({
  meta: {
    id: "code/dead-code-finder",
    name: "Dead Code Finder",
    description:
      "Free online dead code finder — detect potentially unused variables and functions in JavaScript and TypeScript code instantly in your browser. No data is stored. Uses static analysis to identify declarations referenced only once.",
    category: "code",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    keywords: [
      "dead code",
      "unused",
      "variables",
      "functions",
      "analyze",
      "clean",
      "refactor",
      "lint",
      "javascript",
    ],
    examples: [
      {
        title: "Find unused declarations",
        description: "Detect unused variables and functions in JavaScript",
        input:
          "const API_URL = '/api';\nconst unused = 42;\nfunction helper() { return API_URL; }\nfunction orphan() { return 1; }\nhelper();",
        output:
          "Dead Code Analysis (Simple Static Check)\n=========================================\n\nPotentially unused variables (1):\n  - unused (line 2)\n\nPotentially unused functions (1):\n  - orphan (line 4)\n\nNote: This is a basic static analysis. Dynamic usage,\nexports, and indirect references may not be detected.",
      },
    ],
    ui: { inputLanguage: "javascript" },
  },
  inputSchema,
  outputSchema,
  execute,
});
