import { englishSearchFallback } from "@/lib/search-fallback";
import { describe, expect, it } from "vitest";
import { getLocalizedSearchIndex, getSearchTools } from "@/lib/search-data";

describe("localized search index", () => {
  it("uses translations where available and falls back field by field to the registry", () => {
    const { tools, categories } = getLocalizedSearchIndex({
      toolMeta: { json: { formatter: { name: "Formater le JSON" } } },
      categoryMeta: { json: { name: "Données JSON" } },
    });
    const base = getSearchTools().find((tool) => tool.id === "json/formatter");
    expect(tools.find((tool) => tool.id === "json/formatter")).toEqual({
      ...base,
      name: "Formater le JSON",
    });
    expect(categories.find((category) => category.id === "json")?.name).toBe(
      "Données JSON"
    );
    expect(tools).toHaveLength(getSearchTools().length);
  });
});

it("includes every registered tool and category in the fallback", () => {
  const primary = getLocalizedSearchIndex({});
  for (const key of ["tools", "categories"] as const) {
    expect(englishSearchFallback[key].map((entry) => entry.id).sort()).toEqual(
      primary[key].map((entry) => entry.id).sort()
    );
  }
});
