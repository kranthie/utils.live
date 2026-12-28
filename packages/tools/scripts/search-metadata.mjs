import { writeFileSync } from "node:fs";
import registry from "../dist/index.js";

const { getAllCategories, getAllTools } = registry;

// Keep the opt-in search fallback small. Titles and descriptions already
// ship with the English messages. Do not expose examples or executable code.
const tools = getAllTools().map(({ meta }) => ({
  id: meta.id,
  category: meta.category,
  keywords: meta.keywords,
  icon: meta.icon ?? null,
}));
const populated = new Set(tools.map((tool) => tool.category));
const categories = getAllCategories()
  .map(({ id }) => id)
  .filter((id) => populated.has(id));
writeFileSync(
  new URL("../dist/search-metadata.json", import.meta.url),
  JSON.stringify({ tools, categories })
);
