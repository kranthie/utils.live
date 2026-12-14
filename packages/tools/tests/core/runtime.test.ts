import { describe, expect, it } from "vitest";
import { getAllTools } from "../../src";
import { loadToolById } from "../../src/runtime";

describe("browser execution lookup", () => {
  it("loads the exact registered definition for every canonical ID", async () => {
    const registered = getAllTools();
    expect(registered.length).toBeGreaterThan(0);
    for (const tool of registered) {
      // Identity includes its schemas, implementation, and default options.
      expect(await loadToolById(tool.meta.id), tool.meta.id).toBe(tool);
    }
  });

  it("returns undefined for unknown tools, categories, and inherited keys", async () => {
    for (const id of [
      "json/missing",
      "removed/tool",
      "constructor/example",
      "",
    ]) {
      expect(await loadToolById(id)).toBeUndefined();
    }
  });
});
