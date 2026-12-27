import { categoryMeta, toolMeta } from "@/messages/en.json";
import type { SearchIndex } from "./search-data";

// This module is fetched only when the public JSON catalog is denied.
// Reuse the shipped labels without bundling any tool implementations.
// Registry-only keyword aliases and custom icons need the full catalog.
export const englishSearchFallback: SearchIndex = {
  tools: Object.entries(toolMeta).flatMap(([category, members]) =>
    Object.entries(members).map(([slug, { name, description }]) => ({
      id: category + "/" + slug,
      category,
      name,
      description,
      keywords: [slug.replaceAll("-", " ")],
      icon: "🔧",
    }))
  ),
  categories: Object.entries(categoryMeta).map(([id, { name }]) => ({
    id,
    name,
    icon: "🔧",
  })),
};
