import { sameDecimal } from "../json/decimal";
import { readCsvRows } from "./records";
import { createToolError } from "../../core/errors";
import { CSV_PARSE_ERROR } from "../../core/error-codes";

// Papa's built-in dynamic typing strips leading zeros and rewrites timestamps.
// Only infer numbers when JSON serialization retains their decimal value.
export function inferCell(value: string): string | number | boolean | null {
  if (value === "true" || value === "TRUE") return true;
  if (value === "false" || value === "FALSE") return false;
  if (value === "") return null;
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)) {
    return value;
  }

  const number = Number(value);
  if (
    !Number.isFinite(number) ||
    Object.is(number, -0) ||
    (Number.isInteger(number) && !Number.isSafeInteger(number))
  ) {
    return value;
  }
  return sameDecimal(value, String(number)) ? number : value;
}

/** YAML and XML share type inference with the JSON handoff. Resolve names
 * before building objects so a normalized heading cannot hide another cell. */
export function valueRecords(
  source: string,
  options: {
    header: boolean;
    delimiter: string | undefined;
    dynamicTyping: boolean;
    xml?: boolean;
  }
): unknown[] {
  const { header, delimiter, dynamicTyping, xml } = options;
  const rows = readCsvRows(source, delimiter);
  const columns = header
    ? rows.shift()?.map((label) => {
        const name = label.trim();
        return xml ? name.replace(/\s+/g, "_") : name;
      })
    : undefined;
  if (columns && new Set(columns).size !== columns.length)
    throw createToolError({
      code: CSV_PARSE_ERROR,
      message: "Rename duplicate column headings before exporting.",
    });
  if (xml && columns?.some((name) => name.startsWith("@_") || name === "#text"))
    throw createToolError({
      code: CSV_PARSE_ERROR,
      message: "Choose XML element names for the column headings.",
    });
  return rows.map((row, index) => {
    if (columns && row.length !== columns.length)
      throw createToolError({
        code: CSV_PARSE_ERROR,
        message:
          "Data row " +
          (index + 1) +
          " has " +
          row.length +
          " fields. Expected " +
          columns.length +
          ".",
      });
    const values = row.map((cell) =>
      dynamicTyping ? inferCell(cell.trim()) : cell.trim()
    );
    if (!columns && !xml) return values;
    return Object.fromEntries(
      values.map((value, i) => [columns?.[i] ?? "column" + (i + 1), value])
    );
  });
}
