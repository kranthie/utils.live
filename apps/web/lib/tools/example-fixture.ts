import type { ToolExample } from "@utils-live/tools";
import { sectionId } from "@/lib/section-id";
import { pageUrl } from "@/lib/page-url";

export function exampleAnchors(examples: readonly ToolExample[]): string[] {
  const names = new Set<string>();
  return examples.map(({ title }) => "example-" + sectionId(title, names));
}

export function exampleUrl(locale: string, id: string, anchor: string): string {
  return pageUrl(locale, "/tools/" + id) + "#" + encodeURIComponent(anchor);
}

/** Only the published example belongs in a fixture. Keep text as text,
 * including final newlines, empty results and integers beyond JS precision.
 * Never turn a variable result, excerpt or image preview into an assertion. */
export function exampleFixture(
  locale: string,
  tool: string,
  anchor: string,
  example: ToolExample
): string {
  return (
    JSON.stringify(
      {
        version: 1,
        tool,
        title: example.title,
        url: exampleUrl(locale, tool, anchor),
        input: example.input,
        options: example.options ?? {},
        outputKind: example.outputKind ?? "exact",
        ...(example.outputKind
          ? example.outputKind === "image"
            ? {}
            : { sampleOutput: example.output }
          : { expectedOutput: example.output }),
      },
      null,
      2
    ) + "\n"
  );
}
