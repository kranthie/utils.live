// @vitest-environment node
import { expect, it, vi } from "vitest";
import { getAllTools, executeTool } from "@utils-live/tools";
import { getTool } from "@/lib/tools/get-tool";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { cssExample, isCssDesigner } from "@/lib/tools/css-example";

// These reports and the raster fixtures need a real canvas. The browser suite
// compares report downloads, chart labels and decoded image pixels.
const browserReports = new Set([
  "image/color-picker-from-image",
  "image/dominant-colors",
  "image/image-histogram",
  "image/image-info",
]);

function displayedText(id: string, data: Record<string, unknown>): string {
  if (id === "json/json-schema-validator-tool")
    return JSON.stringify(data, null, 2);
  if (id === "code/package-json-merger") return data.original as string;
  if (id === "git/git-diff-viewer") return data.patch as string;
  if (isCssDesigner(id)) return cssExample(id, data).css;
  return presentStandardResult(data, id).output;
}

it("keeps exact example text in sync with what the developer copies", async () => {
  let checked = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-01-15T12:00:00Z"));
  try {
    for (const tool of getAllTools()) {
      const id = tool.meta.id;
      const [category, slug] = id.split("/");
      const page = getTool(category!, slug!);
      expect(page?.examples.length, id).toBeGreaterThan(0);
      for (const sample of page!.examples) {
        const label = id + " · " + sample.title;
        expect(sample.output.trim(), label).not.toBe("");
        if (sample.outputKind === "description") {
          expect(sample.output, label).not.toMatch(/^\(/);
          continue;
        }
        if (
          sample.outputKind === "variable" ||
          sample.outputKind === "image" ||
          browserReports.has(id)
        )
          continue;
        const input =
          typeof sample.input === "string"
            ? { input: sample.input }
            : sample.input;
        const r = await executeTool(tool, input, sample.options);
        if (!r.success) throw new Error(label + " · " + r.error.message);
        const text = displayedText(id, r.data as Record<string, unknown>);
        if (sample.outputKind === "excerpt") {
          expect(text.startsWith(sample.output), label).toBe(true);
          expect(sample.output.length, label).toBeLessThan(text.length);
        } else {
          expect(sample.output, label).toBe(text);
          checked++;
        }
      }
    }
  } finally {
    vi.useRealTimers();
  }
  expect(checked).toBeGreaterThanOrEqual(700);
}, 30000);
