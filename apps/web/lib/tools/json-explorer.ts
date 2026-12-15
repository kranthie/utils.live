import { parseSourceTree } from "@utils-live/tools/json-source-tree";

type JsonNode = ReturnType<typeof parseSourceTree>;

export interface JsonRow {
  id: number;
  parent: number;
  depth: number;
  index: number;
  segment: string;
  key: string;
  type: JsonNode["type"];
  start: number;
  length: number;
  count: number;
  limited: boolean;
  ambiguous: boolean;
  search: string;
  end: number;
}

// A depth-first index keeps the DOM bounded even when every branch is open.
// Values stay in the source, including duplicate members and long numeric IDs.
export function indexJson(
  source: string,
  depthLimit: number,
  showValues: boolean
): JsonRow[] | null {
  if (source.length > 2_000_000) return null;
  const rows: JsonRow[] = [];

  function visit(
    node: JsonNode,
    parent: JsonRow | undefined,
    index: number,
    key: string,
    duplicate: boolean
  ): void {
    const depth = parent ? parent.depth + 1 : 0;
    const children = node.children ?? [];
    const limited = depth >= depthLimit && children.length > 0;
    const raw =
      showValues && !children.length
        ? source.slice(node.offset, node.offset + node.length)
        : "";
    const decoded = raw && node.type === "string" ? (node.value as string) : "";
    const row: JsonRow = {
      id: rows.length,
      parent: parent?.id ?? -1,
      depth,
      index,
      segment: parent?.type === "array" ? String(index) : key,
      key,
      type: node.type,
      start: node.offset,
      length: node.length,
      count: children.length,
      limited,
      ambiguous: duplicate || !!parent?.ambiguous,
      search: (key + "\n" + raw + "\n" + decoded).toLowerCase(),
      end: 0,
    };
    rows.push(row);
    if (!limited && node.type === "object") {
      const keys = children.map(
        (member) => member.children![0]!.value as string
      );
      const seen = new Set<string>();
      const duplicates = new Set<string>();
      for (const key of keys) {
        if (seen.has(key)) duplicates.add(key);
        seen.add(key);
      }
      children.forEach((member, i) =>
        visit(member.children![1]!, row, i, keys[i]!, duplicates.has(keys[i]!))
      );
    } else if (!limited && node.type === "array") {
      children.forEach((child, i) => visit(child, row, i, "", false));
    }
    row.end = rows.length;
  }

  try {
    visit(parseSourceTree(source, 50_000), undefined, 0, "", false);
    return rows;
  } catch {
    // Also covers documents deeper than the browser's parser stack.
    return null;
  }
}

export function jsonPointer(rows: JsonRow[], row: JsonRow): string {
  const segments: string[] = [];
  for (
    let current = row;
    current.parent >= 0;
    current = rows[current.parent]!
  ) {
    segments.push(
      "/" + current.segment.replace(/~/g, "~0").replace(/\//g, "~1")
    );
  }
  return segments.reverse().join("");
}

export function visibleJsonRows(rows: JsonRow[], open: Set<number>): JsonRow[] {
  const visible: JsonRow[] = [];
  for (let id = 0; id < rows.length; ) {
    const row = rows[id]!;
    visible.push(row);
    id = open.has(id) ? id + 1 : row.end;
  }
  return visible;
}
