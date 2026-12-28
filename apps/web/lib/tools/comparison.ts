/** Use the same two examples for display, single-side copy, and execution. */
export function inputPair(
  value: string | Record<string, unknown>
): [string, string] | undefined {
  if (typeof value === "string") return;
  const left = value.input1 ?? value.input;
  const right = value.input2 ?? value.second;
  if (typeof left === "string" && typeof right === "string")
    return [left, right];
}

export function pairLabels(id: string): [string, string] {
  switch (id) {
    case "json/json-schema-validator-tool":
      return ["JSON data", "JSON Schema"];
    case "network/ip-in-cidr-checker":
      return ["IP address", "CIDR block"];
    case "code/package-json-merger":
      return ["Base", "Overlay"];
    case "yaml/merge":
      return ["Base YAML", "Second YAML"];
    case "csv/merge":
      return ["First CSV", "Second CSV"];
    case "feeds/feed-merger":
      return ["First feed", "Second feed"];
    case "api/openapi-merger":
      return ["First spec", "Second spec"];
    case "datetime/date-difference":
    case "datetime/workdays-calculator":
      return ["Start date", "End date"];
    case "datetime/duration-calculator":
      return ["First duration", "Second duration"];
    case "text/similarity-score":
    case "text/semantic-diff":
      return ["First text", "Second text"];
    default:
      return ["Original", "Modified"];
  }
}

export type DetailMode =
  | "lines"
  | "report"
  | "changes"
  | "words"
  | "score"
  | "values"
  | "migration";

export function detailModes(id: string): DetailMode[] | undefined {
  switch (id) {
    case "datetime/date-difference":
    case "datetime/workdays-calculator":
    case "datetime/duration-calculator":
      return ["values", "report"];
    case "git/git-diff-viewer":
      return ["lines", "report"];
    case "text/diff":
      return ["words", "lines", "report"];
    case "text/semantic-diff":
    case "text/similarity-score":
      return ["score", "lines", "report"];
    case "sql/schema-diff":
      return ["changes", "lines", "migration", "report"];
    case "api/openapi-diff":
    case "sql/diff":
    case "yaml/diff":
    case "xml/diff":
    case "csv/diff":
      return ["changes", "lines", "report"];
    default:
      return undefined;
  }
}

export interface DetailedComparison {
  data: Record<string, unknown>;
  report: string;
}
