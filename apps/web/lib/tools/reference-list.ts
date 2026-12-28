export function hasReferenceList(id: string): boolean {
  return (
    id.startsWith("reference/") ||
    id === "misc/mime-type-reference" ||
    id === "misc/html-entity-reference" ||
    id === "network/http-headers-reference"
  );
}

export type ReferenceEntry = Record<string, string>;

export interface ReferenceListData {
  entries: ReferenceEntry[];
  total: number;
}

export function referenceList(
  data: Record<string, unknown>
): ReferenceListData | undefined {
  if (!Array.isArray(data.entries) || typeof data.total !== "number") return;
  const entries: unknown[] = data.entries;
  if (
    !entries.every(
      (item): item is ReferenceEntry =>
        item !== null &&
        typeof item === "object" &&
        !Array.isArray(item) &&
        Object.values(item).every((value) => typeof value === "string")
    )
  )
    return;
  return { entries, total: data.total };
}
