/** Keep links readable and stable when prose above a heading changes.
 * Match the source lines that react-markdown exposes on its h2 elements. */
export function guideOutline(
  source: string
): { id: string; title: string; line: number }[] {
  const result: { id: string; title: string; line: number }[] = [];
  const names = new Set<string>();
  let fence = "";
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    const delimiter = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (delimiter) {
      if (!fence) fence = delimiter;
      else if (delimiter.startsWith(fence)) fence = "";
      continue;
    }
    if (fence || !line.startsWith("## ")) continue;
    const title = line.slice(3).replace(/[`*]/g, "").trim();
    const base =
      title
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
        .replace(/^-|-$/g, "") || "section";
    let id = base;
    let n = 1;
    while (names.has(id)) id = base + "-" + ++n;
    names.add(id);
    result.push({ id, title, line: index + 1 });
  }
  return result;
}

interface SyntaxNode {
  value?: unknown;
  children?: SyntaxNode[];
}
export function snippetSource(node: SyntaxNode | undefined): string {
  if (typeof node?.value === "string") return node.value;
  return node?.children?.map(snippetSource).join("") ?? "";
}
