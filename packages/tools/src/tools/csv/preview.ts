import Papa from "papaparse";

export interface DataGrid {
  /** Column labels are positional, not object keys. */
  columns: string[];
  rows: string[][];
  /** Number of data records before the display limit. */
  total: number;
}

export function gridFromRows(
  rows: string[][],
  header: boolean,
  limit: number
): DataGrid {
  const names = header ? (rows[0] ?? []) : [];
  const start = header && rows.length ? 1 : 0;
  const records = rows.slice(start, start + limit);
  const width = records.reduce(
    (max, row) => Math.max(max, row.length),
    names.length
  );
  const columns = Array.from({ length: width }, (_, i) => names[i] ?? "");
  return { columns, rows: records, total: rows.length - start };
}

/** Parse generated delimited text without coercing numbers or renaming duplicate headers. */
export function previewDelimited(
  source: string,
  options: { header: boolean; delimiter: string; tsv?: boolean },
  limit = 1000
): DataGrid | undefined {
  if (!source) return { columns: [], rows: [], total: 0 };
  if (options.tsv) {
    // csv/to-tsv uses literal tab separators and does not add CSV quotes.
    return gridFromRows(
      source.split(/\r\n|\n|\r/).map((row) => row.split("\t")),
      options.header,
      limit
    );
  }
  const result = Papa.parse<string[]>(source, {
    delimiter: options.delimiter,
    dynamicTyping: false,
    header: false,
  });
  if (result.errors.some((error) => error.type !== "Delimiter")) return;
  return gridFromRows(result.data, options.header, limit);
}

/** A single preview record is enough for the filter builder. */
export function firstRecord(source: string, delimiter: string): string[] {
  if (!source.trim()) return [];
  return (
    Papa.parse<string[]>(source, {
      delimiter,
      dynamicTyping: false,
      header: false,
      skipEmptyLines: true,
      preview: 1,
    }).data[0] ?? []
  );
}

export const comparisons = [
  "==",
  "!=",
  ">",
  ">=",
  "<",
  "<=",
  "contains",
  "startsWith",
  "endsWith",
] as const;

export type Comparison = (typeof comparisons)[number];

export function parseCondition(filter: string):
  | {
      column: string;
      operator: Comparison;
      value: string;
      quoted: boolean;
    }
  | undefined {
  const expression = filter.trim();
  // A quoted heading can itself contain a comparison or a double quote.
  // The first operator outside the heading starts the comparison, even
  // when its value contains symbols such as ">".
  const named = expression.match(
    /^"((?:[^"]|"")*)"\s*(==|!=|>=|<=|>|<|contains\b|startsWith\b|endsWith\b)\s*(.+)$/i
  );
  const parts =
    named ??
    expression.match(
      /^(.+?)(==|!=|>=|<=|>|<|\s(?:contains|startsWith|endsWith)\s)(.+)$/i
    );
  if (!parts) return;
  const column = named ? parts[1]!.replaceAll('""', '"') : parts[1]!.trim();
  const operator = comparisons.find(
    (op) => op.toLowerCase() === parts[2]!.trim().toLowerCase()
  );
  const literal = parts[3]!.trim();
  if (!operator || !literal) return;
  const quoted =
    literal.length >= 2 &&
    (literal[0] === '"' || literal[0] === "'") &&
    literal.at(-1) === literal[0];
  return {
    column,
    operator,
    value: quoted ? literal.slice(1, -1) : literal,
    quoted,
  };
}

/** Equality in the builder always means exact text, including leading zeros. */
export function conditionFor(
  column: string,
  operator: Comparison,
  value: string
): string {
  const name = /^[\w.-]+$/.test(column)
    ? column
    : '"' + column.replaceAll('"', '""') + '"';
  const literal = /^[<>]/.test(operator) ? value.trim() : '"' + value + '"';
  return [name, operator, literal].join(" ");
}
