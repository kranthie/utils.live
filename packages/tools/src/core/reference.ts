import { z } from "zod";

// The text report, searchable list and JSON download must describe the same
// rows in the same order. Keep the catalog in its tool's lazy-loaded chunk.
export const referenceFields = {
  entries: z.array(z.record(z.string(), z.string())),
  total: z.number().int().nonnegative(),
};

function normalize(value: string): string {
  return value
    .normalize("NFC")
    .toLowerCase()
    .replace(/\uFE0F/g, "");
}

export function searchReference<T>(
  rows: T[],
  filter: string | undefined,
  fields: (row: T) => readonly string[]
): T[] {
  // Nonbreaking space is a literal search term in the entity reference.
  const query = normalize(filter === "\u00A0" ? filter : (filter ?? "").trim());
  if (!query) return rows;
  const exact: T[] = [];
  const partial: T[] = [];
  for (const row of rows) {
    const values = fields(row).map(normalize);
    if (values.includes(query)) exact.push(row);
    else if (values.some((value) => value.includes(query))) partial.push(row);
  }
  return [...exact, ...partial];
}

export function unicodeSequence(value: string): string {
  return Array.from(
    value,
    (char) =>
      "U+" + char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")
  ).join(" ");
}
