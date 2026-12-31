import { describe, expect, it } from "vitest";
import { chapters } from "@/lib/tools/field-notes";
import { getAllToolCards } from "@/lib/tools/get-tool";
import { toolNotes } from "@/lib/tools/tool-notes";

describe("task-specific guidance", () => {
  const catalog = getAllToolCards();

  it("publishes a distinct, readable answer for every tool in each revised category", () => {
    const bodies = new Set<string>();
    const headings = new Set<string>();
    for (const [category, { updated, entries }] of Object.entries(chapters)) {
      const ids = catalog
        .filter((tool) => tool.category === category)
        .map(({ id }) => id);
      expect(ids.length, category).toBeGreaterThan(0);
      expect(Object.keys(entries).sort(), category).toEqual(ids.sort());
      expect(new Date(updated).toISOString().slice(0, 10), category).toBe(
        updated
      );
      for (const id of ids) {
        const { heading, text } = entries[id]!;
        expect(heading.trim(), id).toBe(heading);
        expect(text.trim(), id).toBe(text);
        expect(heading.length, id).toBeGreaterThan(0);
        expect(text.length, id).toBeGreaterThan(0);
        expect(headings.has(heading), id + " · " + heading).toBe(false);
        expect(bodies.has(text), id).toBe(false);
        expect(toolNotes("en", id)?.sections[0], id).toEqual(entries[id]);
        expect(toolNotes("fr", id)).toBeUndefined();
        headings.add(heading);
        bodies.add(text);
      }
    }
  });

  it("preserves the pre-existing walkthroughs and omits unpublished notes", () => {
    expect(toolNotes("en", "math/prime-checker")?.sections).toContainEqual(
      expect.objectContaining({ heading: "Why is 97 prime?" })
    );
    expect(toolNotes("en", "json/unknown")).toBeUndefined();
    expect(toolNotes("en", "constructor")).toBeUndefined();
  });
});
