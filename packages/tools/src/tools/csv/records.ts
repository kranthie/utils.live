import Papa from "papaparse";
import { CSV_PARSE_ERROR } from "../../core/error-codes";
import { createToolError } from "../../core/errors";

function invalid(message: string): never {
  throw createToolError({ code: CSV_PARSE_ERROR, message });
}

/** A cleared input field requests automatic detection. Never pass an
 * empty separator to unparse, which would concatenate adjacent cells. */
export function csvDelimiter(
  source: string,
  delimiter: string | undefined
): string {
  if (delimiter && Papa.BAD_DELIMITERS.includes(delimiter))
    invalid("Choose a field delimiter other than a quote or line break.");
  return (
    delimiter ||
    Papa.parse<string[]>(source, { preview: 10, skipEmptyLines: true }).meta
      .delimiter
  );
}

/** Parse positionally so duplicate headers and integer-like keys stay in source order. */
export function readCsvRows(
  source: string,
  delimiter: string | undefined,
  label = "CSV",
  skipEmptyLines = true
): string[][] {
  // Papa's skipEmptyLines drops both blank lines and the valid, explicitly
  // quoted one-field record "". Detect the separator on a short sample with
  // blank lines ignored, then use raw row offsets to distinguish the two.
  const separator = csvDelimiter(source, delimiter);
  const data: string[][] = [];
  const bom = source.startsWith("\uFEFF") ? 1 : 0;
  let start = bom;
  Papa.parse<string[]>(source, {
    delimiter: separator,
    skipEmptyLines: false,
    step({ data: row, errors, meta }) {
      if (errors[0]) invalid(label + ": " + errors[0].message);
      if (
        !skipEmptyLines ||
        row.length !== 1 ||
        row[0] !== "" ||
        source[start] === '"'
      )
        data.push(row);
      // Papa strips the leading BOM before computing its UTF-16 cursor.
      start = meta.cursor + bom;
    },
  });
  return data;
}

/** An empty line is ambiguous in a single-column file. Keep that record
 * explicit even when the caller did not request quotes on every field. */
export function writeCsvRows(
  rows: string[][],
  options: { delimiter: string; newline?: string; quotes?: boolean }
): string {
  if (Papa.BAD_DELIMITERS.includes(options.delimiter))
    invalid("Choose a field delimiter other than a quote or line break.");
  const quoteEmpty = rows.some((row) => row.length === 1 && row[0] === "");
  return Papa.unparse(rows, {
    ...options,
    delimiter: options.delimiter || ",",
    quotes:
      options.quotes ||
      (quoteEmpty
        ? (value: unknown, index: number) => index === 0 && value === ""
        : false),
  });
}

type Row = Record<string, string>;

interface CsvTable {
  columns: string[];
  rows: Row[];
  label: string;
}

/** Matching records by header requires a unique, rectangular table. */
export function readCsvTable(
  source: string,
  delimiter: string | undefined,
  header: boolean,
  label: string
): CsvTable {
  const data = readCsvRows(source, delimiter, label);
  const columns = header
    ? (data.shift() ?? [])
    : (data[0]?.map((_, index) => String(index)) ?? []);
  const seen = new Set<string>();
  for (const column of columns) {
    if (seen.has(column)) {
      invalid(
        `${label} has duplicate column ${JSON.stringify(column)}. Rename one before matching rows.`
      );
    }
    seen.add(column);
  }
  const rows = data.map((row, index) => {
    if (row.length !== columns.length) {
      invalid(
        `${label} data row ${index + 1} has ${row.length} fields. Expected ${columns.length}.`
      );
    }
    return Object.fromEntries(columns.map((name, i) => [name, row[i]!]));
  });
  return { columns, rows, label };
}

/** Never silently collapse records or switch to positional matching. */
export function indexByKey(table: CsvTable, key: string): Map<string, number> {
  const label = `${table.label} column ${JSON.stringify(key)}`;
  if (!table.columns.includes(key)) {
    invalid(`${label} was not found. Check the column name in both inputs.`);
  }
  const index = new Map<string, number>();
  table.rows.forEach((row, i) => {
    const value = row[key]!;
    if (!value.trim())
      invalid(`${label} has a blank key at data row ${i + 1}.`);
    const previous = index.get(value);
    if (previous !== undefined) {
      invalid(
        `${label} has a duplicate key at data rows ${previous + 1} and ${i + 1}. Choose a unique key or deduplicate the input first.`
      );
    }
    index.set(value, i);
  });
  return index;
}
