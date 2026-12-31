import type { fenceLines } from "./document-lines";

type Alignment = "left" | "center" | "right";

/** Without padding an unpaired backslash escapes the following separator. */
export function protectBoundary(cell: string): string {
  return /(?<!\\)(?:\\\\)*\\$/.test(cell) ? cell + " " : cell;
}

interface ParsedTable {
  endIndex: number;
  headers: string[];
  rows: string[][];
  alignments: Alignment[];
}

/**
 * Parses alignment from separator cell.
 */
function parseAlignment(separator: string): Alignment {
  const trimmed = separator.trim();
  const hasLeft = trimmed.startsWith(":");
  const hasRight = trimmed.endsWith(":");

  if (hasLeft && hasRight) return "center";
  if (hasRight) return "right";
  return "left";
}

/** A pipe after an odd run of backslashes is part of the cell. */
function splitRow(line: string): string[] {
  const text = line.trim();
  const cells: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\\") {
      i++;
    } else if (text[i] === "|") {
      if (i > 0) cells.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (!start) return [];
  if (start < text.length) cells.push(text.slice(start).trim());
  return cells;
}

// Keep other Markdown blocks out of the table, even when they contain a pipe.
function startsBlock(line: string): boolean {
  return /^(?: {4}| {0,3}(?:\t|#{1,6}(?:[ \t]|$)|>|(?:[-+*]|\d{1,9}[.)])[ \t]|\[[^\]]+\]:[ \t]|<!--))/.test(
    line
  );
}

export function parseTable(
  lines: string[],
  startLine: number,
  fences: ReturnType<typeof fenceLines>
): ParsedTable | null {
  const header = lines[startLine];
  const separator = lines[startLine + 1];
  if (
    !header?.includes("|") ||
    !separator?.includes("|") ||
    startsBlock(header) ||
    startsBlock(separator) ||
    fences[startLine] ||
    fences[startLine + 1]
  )
    return null;
  const headers = splitRow(header);
  const separators = splitRow(separator);
  if (
    !headers.length ||
    separators.length !== headers.length ||
    !separators.every((cell) => /^:?-+:?$/.test(cell))
  )
    return null;

  const rows: string[][] = [];
  let endIndex = startLine + 1;
  while (endIndex + 1 < lines.length && !fences[endIndex + 1]) {
    const next = lines[endIndex + 1]!;
    if (startsBlock(next)) break;
    const cells = splitRow(next);
    if (!cells.length) break;
    rows.push(cells);
    endIndex++;
  }

  return {
    endIndex,
    headers,
    rows,
    alignments: separators.map(parseAlignment),
  };
}
