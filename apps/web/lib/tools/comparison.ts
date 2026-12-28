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
