/** Never parse identifiers as numbers or discard spaces from a custom alphabet. */
export function identifierValues(
  tool: string,
  output: string,
  input: Record<string, unknown>
): string[] | undefined {
  if (!tool.startsWith("identifiers/") || !output) return;
  if (tool === "identifiers/uuid-v5-generator") return [output];
  const bulk = tool === "identifiers/bulk-id-generator";
  const separator = bulk ? input.separator : undefined;
  const delimiter =
    separator === "comma"
      ? ", "
      : separator === "space"
        ? " "
        : separator === "tab"
          ? "\t"
          : "\n";
  const rows = output.split(delimiter);
  // A custom alphabet can contain a delimiter. Only split unambiguous batches.
  const count = input.count ?? (bulk ? 10 : 1);
  if (rows.length !== count || rows.some((row) => row === "")) return;
  return rows;
}
