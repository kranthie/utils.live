import { expect, it } from "vitest";
import { getAllCategories, getAllTools } from "@utils-live/tools";
import { toolSummary } from "@/lib/tools/tool-summary";
import messages from "@/messages/en.json";

it("describes the same task on directory cards and published sharing images", () => {
  const titles: Record<
    string,
    Record<string, { description: string }>
  > = messages.toolMeta;
  const groups: Record<string, { description: string }> = messages.categoryMeta;
  for (const { id, description } of getAllCategories()) {
    expect(groups[id]?.description, id).toBe(description);
  }
  for (const { meta } of getAllTools()) {
    const [category, slug] = meta.id.split("/");
    const localized = titles[category!]?.[slug!]?.description;
    expect(localized, meta.id).toBeTruthy();
    const summary = toolSummary(meta.id, localized!, "en");
    expect(summary, meta.id).toEqual(
      toolSummary(meta.id, meta.description, "en")
    );
    expect(summary, meta.id).not.toMatch(/^Free online|…$|\.\.\.$/);
    expect(summary, meta.id).toMatch(/[.?!]$/);
  }
});

it("preserves translated cards, decimals and names with punctuation", () => {
  const localized = "Comparez des documents JSON. Copiez les changements.";
  expect(toolSummary("json/diff", localized, "fr")).toEqual(localized);
  expect(
    toolSummary("test/card", "Inspect Node.js 24.1. Check configuration.", "en")
  ).toEqual("Inspect Node.js 24.1.");
});
