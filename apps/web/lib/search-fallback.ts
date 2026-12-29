import metadata from "@utils-live/tools/search-metadata.json";
import { categoryMeta, toolMeta } from "@/messages/en.json";
import { getCategoryIcon } from "./search-icons";
import type { SearchIndex } from "./search-data";

const labels: Record<
  string,
  Record<string, { name: string; description: string }>
> = toolMeta;
const groups: Record<string, { name: string }> = categoryMeta;

// Fetched only if the English catalog is unavailable or invalid. Match registry order,
// ranking keywords, icons and translations without loading the tool engines.
export const englishSearchFallback: SearchIndex = {
  tools: metadata.tools.map(({ id, category, keywords, icon }) => {
    const slug = id.slice(category.length + 1);
    const label = labels[category]?.[slug];
    return {
      id,
      category,
      keywords,
      name: label?.name ?? slug,
      description: label?.description ?? "",
      icon: icon ?? getCategoryIcon(category),
    };
  }),
  categories: metadata.categories.map((id) => ({
    id,
    name: groups[id]?.name ?? id,
    icon: getCategoryIcon(id),
  })),
};
