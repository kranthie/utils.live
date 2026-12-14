type CompareKeys = (left: string, right: string) => number;

/** Change layout using the original JSON tokens, including exact numbers and escapes. */
export function formatJsonSource(
  source: string,
  indent: number,
  compareKeys?: CompareKeys,
  deep = true
): string {
  // Use the native parser for strict grammar checks and familiar error positions.
  JSON.parse(source);
  const tokens = source.match(/"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g)!;
  if (!indent && !compareKeys) return tokens.join("");

  let cursor = 0;
  function render(depth: number): string {
    const opening = tokens[cursor++]!;
    if (opening !== "{" && opening !== "[") return opening;
    const closing = opening === "{" ? "}" : "]";
    if (tokens[cursor] === closing) {
      cursor++;
      return opening + closing;
    }

    const children: string[] = [];
    const sorted =
      opening === "{" && compareKeys && (deep || depth === 0)
        ? new Map<string, string>()
        : undefined;
    do {
      if (opening === "{") {
        const key = tokens[cursor++]!;
        cursor++; // colon
        const member = key + (indent ? ": " : ":") + render(depth + 1);
        if (sorted) {
          const name = JSON.parse(key) as string;
          if (sorted.has(name)) {
            throw new Error(
              `Cannot sort duplicate key ${key}. Format without sorting to preserve both entries.`
            );
          }
          sorted.set(name, member);
        } else {
          children.push(member);
        }
      } else {
        children.push(render(depth + 1));
      }
    } while (tokens[cursor++] === ",");
    if (sorted) {
      for (const name of [...sorted.keys()].sort(compareKeys)) {
        children.push(sorted.get(name)!);
      }
    }
    if (!indent) return opening + children.join(",") + closing;
    const line = "\n" + " ".repeat(depth * indent);
    const childLine = line + " ".repeat(indent);
    return (
      opening + childLine + children.join("," + childLine) + line + closing
    );
  }
  return render(0);
}
