import { isSearchIndex } from "@/lib/search-index-response";
import en from "@/messages/en.json";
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

it("keeps every translation, keyword, icon and tie break in the bundled catalog", () => {
  expect(englishSearchFallback).toEqual(getLocalizedSearchIndex(en));
});

it("rejects incomplete catalogs, unusable routes and broken search fields", () => {
  const index = getLocalizedSearchIndex(en);
  expect(isSearchIndex(index)).toBe(true);
  const tool = index.tools[0]!;
  const group = index.categories.find((g) => g.id === tool.category)!;
  const one = { tools: [tool], categories: [group] };
  expect(isSearchIndex(one)).toBe(true);
  for (const value of [
    null,
    {},
    { tools: [], categories: [] },
    { tools: [tool], categories: [] },
    { tools: [null], categories: [{}] },
    { tools: [tool, tool], categories: [group] },
    { tools: [tool], categories: [group, group] },
    { tools: [tool], categories: [group, { ...group, id: "empty" }] },
    ...[
      { id: "../about" },
      { id: "json/../contact" },
      { category: "missing" },
      { name: 12 },
      { description: null },
      { icon: "" },
      { keywords: "json" },
      { keywords: [null] },
    ].map((partial) => ({ ...one, tools: [{ ...tool, ...partial }] })),
  ])
    expect(isSearchIndex(value)).toBe(false);
});
