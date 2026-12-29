import type { SearchIndex } from "./search-data";

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}
function label(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// Never publish a partially valid catalog. The palette and the homepage
// share this object and use these fields for ranking, routing and rendering.
export function isSearchIndex(value: unknown): value is SearchIndex {
  if (
    !object(value) ||
    !Array.isArray(value.tools) ||
    !value.tools.length ||
    !Array.isArray(value.categories) ||
    !value.categories.length
  )
    return false;
  const groups = new Set<string>();
  for (const entry of value.categories as unknown[]) {
    if (
      !object(entry) ||
      !label(entry.id) ||
      !label(entry.name) ||
      !label(entry.icon) ||
      !/^[a-z0-9-]+$/.test(entry.id) ||
      groups.has(entry.id)
    )
      return false;
    groups.add(entry.id);
  }
  const ids = new Set<string>();
  const occupied = new Set<string>();
  for (const item of value.tools as unknown[]) {
    if (
      !object(item) ||
      !label(item.id) ||
      !label(item.name) ||
      !label(item.description) ||
      !label(item.icon) ||
      !label(item.category) ||
      !groups.has(item.category) ||
      !item.id.startsWith(item.category + "/") ||
      !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(item.id) ||
      ids.has(item.id) ||
      !Array.isArray(item.keywords) ||
      !item.keywords.every(label)
    )
      return false;
    ids.add(item.id);
    occupied.add(item.category);
  }
  return occupied.size === groups.size;
}
