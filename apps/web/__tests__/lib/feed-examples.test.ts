import { afterEach, expect, it, vi } from "vitest";
import { getAllTools, executeTool } from "@utils-live/tools";
import { getTool } from "@/lib/tools/get-tool";
import { presentStandardResult } from "@/lib/tools/standard-result";

afterEach(() => {
  vi.useRealTimers();
});
it("publishes the actual XML, HTML or JSON a developer will copy for every feed example", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-01-15T12:00:00Z"));
  const tools = getAllTools().filter((t) => t.meta.category === "feeds");
  expect(tools.length).toBeGreaterThanOrEqual(16);
  for (const tool of tools) {
    const id = tool.meta.id;
    const page = getTool("feeds", id.slice("feeds/".length));
    expect(page?.examples.length, id).toBeGreaterThan(0);
    for (const example of page!.examples) {
      const input =
        typeof example.input === "string"
          ? { input: example.input }
          : example.input;
      const result = await executeTool(tool, input, example.options);
      if (!result.success) throw new Error(result.error.message);
      const { output } = presentStandardResult(
        result.data as Record<string, unknown>,
        id
      );
      expect(example.output, id).toBe(output);
      const variable = [
        "feeds/rss-generator",
        "feeds/atom-generator",
        "feeds/feed-merger",
      ].includes(id);
      expect(example.outputKind, id).toBe(variable ? "variable" : undefined);
    }
  }
});
