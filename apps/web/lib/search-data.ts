/**
 * Generates search data from the tool registry.
 * This replaces the hardcoded tool list in global-search.tsx.
 */

import { getCategoryIcon } from "./search-icons";
import type { AbstractIntlMessages } from "next-intl";
import { getAllTools, getAllCategories } from "@utils-live/tools";

interface SearchTool {
  id: string;
  name: string;
  description: string;
  category: string;
  keywords: string[];
  icon: string;
}

interface SearchCategory {
  id: string;
  name: string;
  icon: string;
}

let cachedTools: SearchTool[] | null = null;
let cachedCategories: SearchCategory[] | null = null;

export function getSearchTools(): SearchTool[] {
  if (cachedTools) return cachedTools;

  cachedTools = getAllTools().map((tool) => ({
    id: tool.meta.id,
    name: tool.meta.name,
    description: tool.meta.description,
    category: tool.meta.category,
    keywords: tool.meta.keywords,
    icon: tool.meta.icon ?? getCategoryIcon(tool.meta.category),
  }));

  return cachedTools;
}

export function getSearchCategories(): SearchCategory[] {
  if (cachedCategories) return cachedCategories;

  const categories = getAllCategories();
  // Only include categories that have registered tools
  const toolCategories = new Set(getAllTools().map((t) => t.meta.category));

  cachedCategories = categories
    .filter((cat) => toolCategories.has(cat.id))
    .map((cat) => ({
      id: cat.id,
      name: cat.name,
      icon: getCategoryIcon(cat.id),
    }));

  return cachedCategories;
}

export interface SearchIndex {
  tools: SearchTool[];
  categories: SearchCategory[];
}

export function getLocalizedSearchIndex(
  messages: AbstractIntlMessages
): SearchIndex {
  const toolMeta = messages.toolMeta as
    | Record<string, Record<string, Record<string, string>>>
    | undefined;
  const categoryMeta = messages.categoryMeta as
    | Record<string, Record<string, string>>
    | undefined;

  return {
    tools: getSearchTools().map((tool) => {
      const [category, slug] = tool.id.split("/");
      const translated = toolMeta?.[category ?? ""]?.[slug ?? ""];
      return {
        ...tool,
        name: translated?.name ?? tool.name,
        description: translated?.description ?? tool.description,
      };
    }),
    categories: getSearchCategories().map((category) => ({
      ...category,
      name: categoryMeta?.[category.id]?.name ?? category.name,
    })),
  };
}
