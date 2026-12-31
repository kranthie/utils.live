import { isNode, LineCounter, parseAllDocuments } from "yaml";

export type Manifest = Record<string, unknown>;
export function mapping(value: unknown): value is Manifest {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface Inspection {
  data: Manifest;
  errors: string[];
  line: (...path: (string | number)[]) => number;
}

/** Read actual YAML keys and keep source positions for diagnostics. */
export function inspectYaml(text: string): Inspection[] {
  const counter = new LineCounter();
  const docs = parseAllDocuments(text, {
    lineCounter: counter,
    merge: true,
    prettyErrors: false,
  });
  const results: Inspection[] = [];
  for (const doc of docs) {
    const errors = doc.errors.map(
      (error) =>
        "Line " + counter.linePos(error.pos[0]).line + ": " + error.message
    );
    if (!doc.contents && !errors.length) continue;
    const line = (...path: (string | number)[]): number => {
      const node = doc.getIn(path, true);
      return counter.linePos(
        isNode(node) ? (node.range?.[0] ?? 0) : (doc.range?.[0] ?? 0)
      ).line;
    };
    let data: Manifest = {};
    if (!errors.length) {
      try {
        const value: unknown = doc.toJS({ maxAliasCount: 100 });
        if (mapping(value)) data = value;
        else
          errors.push(
            "Line " + line() + ": Expected a YAML mapping at the document root."
          );
      } catch {
        errors.push(
          "Unable to resolve YAML aliases. Check the referenced anchors and reduce repeated nesting."
        );
      }
    }
    results.push({ data, errors, line });
  }
  if (!results.length)
    results.push({
      data: {},
      errors: ["No YAML document found."],
      line: () => 1,
    });
  return results;
}
