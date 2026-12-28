export interface CodeLine {
  number: number;
  text: string;
}

export interface ComparisonRow {
  left?: CodeLine;
  right?: CodeLine;
  changed: boolean;
}

// Use a single row for matching lines on both sides. Trim identical leading
// and trailing lines before allocating a bounded comparison matrix.
export function alignLines(
  original: string,
  modified: string
): ComparisonRow[] | null {
  const a = original.split("\n", 10001);
  const b = modified.split("\n", 10001);
  if (a.length + b.length > 10000) return null;
  const rows: ComparisonRow[] = [];
  let left = 0;
  let right = 0;
  const nextLeft = (): CodeLine => ({ number: left + 1, text: a[left++]! });
  const nextRight = (): CodeLine => ({ number: right + 1, text: b[right++]! });
  function match(): void {
    rows.push({ left: nextLeft(), right: nextRight(), changed: false });
  }
  while (left < a.length && right < b.length && a[left] === b[right]) match();
  let ae = a.length;
  let be = b.length;
  while (ae > left && be > right && a[ae - 1] === b[be - 1]) {
    ae--;
    be--;
  }

  const start = left;
  const width = be - start + 1;
  const cells = (ae - start + 1) * width;
  if (cells > 1_000_000) return null;
  const lengths = new Uint16Array(cells);
  const at = (i: number, j: number): number => (i - start) * width + j - start;
  for (let i = ae - 1; i >= start; i--) {
    for (let j = be - 1; j >= start; j--) {
      lengths[at(i, j)] =
        a[i] === b[j]
          ? 1 + lengths[at(i + 1, j + 1)]!
          : Math.max(lengths[at(i + 1, j)]!, lengths[at(i, j + 1)]!);
    }
  }

  while (left < ae || right < be) {
    if (left < ae && right < be && a[left] === b[right]) {
      match();
      continue;
    }
    const removed: CodeLine[] = [];
    const added: CodeLine[] = [];
    while (left < ae || right < be) {
      if (left < ae && right < be && a[left] === b[right]) break;
      if (
        right === be ||
        (left < ae &&
          lengths[at(left + 1, right)]! >= lengths[at(left, right + 1)]!)
      )
        removed.push(nextLeft());
      else added.push(nextRight());
    }
    for (let k = 0; k < Math.max(removed.length, added.length); k++) {
      rows.push({ left: removed[k], right: added[k], changed: true });
    }
  }
  while (left < a.length) match();
  return rows;
}

// Code points keep a change between two emoji from splitting a surrogate pair.
export function changedSpan(
  text: string,
  other: string
): [string, string, string] {
  if (!other || text.length + other.length > 8192) return ["", text, ""];
  const a = Array.from(text);
  const b = Array.from(other);
  let prefix = 0;
  let suffix = 0;
  const common = Math.min(a.length, b.length);
  while (prefix < common && a[prefix] === b[prefix]) prefix++;
  while (
    suffix < common - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  )
    suffix++;
  return [
    a.slice(0, prefix).join(""),
    a.slice(prefix, a.length - suffix).join(""),
    a.slice(a.length - suffix).join(""),
  ];
}
