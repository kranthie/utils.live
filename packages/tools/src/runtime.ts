import type { Tool } from "./types";

export { executeTool } from "./core/executor";
export { ToolExecutionError } from "./types/error";

// Literal imports let the browser load one category without registering the full catalog.
const categories = new Map<string, () => Promise<Record<string, Tool>>>([
  ["api", () => import("./tools/api")],
  ["code", () => import("./tools/code")],
  ["color", () => import("./tools/color")],
  ["communication", () => import("./tools/communication")],
  ["crypto", () => import("./tools/crypto")],
  ["css", () => import("./tools/css")],
  ["csv", () => import("./tools/csv")],
  ["data", () => import("./tools/data")],
  ["datetime", () => import("./tools/datetime")],
  ["devops", () => import("./tools/devops")],
  ["diagram", () => import("./tools/diagram")],
  ["encoding", () => import("./tools/encoding")],
  ["feeds", () => import("./tools/feeds")],
  ["git", () => import("./tools/git")],
  ["html", () => import("./tools/html")],
  ["identifiers", () => import("./tools/identifiers")],
  ["image", () => import("./tools/image")],
  ["json", () => import("./tools/json")],
  ["jwt", () => import("./tools/jwt")],
  ["legal", () => import("./tools/legal")],
  ["markdown", () => import("./tools/markdown")],
  ["math", () => import("./tools/math")],
  ["misc", () => import("./tools/misc")],
  ["network", () => import("./tools/network")],
  ["reference", () => import("./tools/reference")],
  ["regex", () => import("./tools/regex")],
  ["sql", () => import("./tools/sql")],
  ["svg", () => import("./tools/svg")],
  ["text", () => import("./tools/text")],
  ["toml", () => import("./tools/toml")],
  ["validation", () => import("./tools/validation")],
  ["web", () => import("./tools/web")],
  ["xml", () => import("./tools/xml")],
  ["yaml", () => import("./tools/yaml")],
]);

export async function loadToolById(id: string): Promise<Tool | undefined> {
  const [category] = id.split("/", 1);
  const loadCategory = categories.get(category ?? "");
  if (!loadCategory) return undefined;
  const definitions = await loadCategory();
  return Object.values(definitions).find((tool) => tool.meta.id === id);
}
