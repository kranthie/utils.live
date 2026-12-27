import { toolIntro } from "@/lib/tools/tool-intro";

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

/** Keep the tool's own explanation, without padding it with keywords. */
export function getToolSeoDescription(description: string): string {
  const intro = toolIntro(description.trim());
  if (intro.length <= 160) return intro;

  // Keep a long first sentence intact if it needs an editorial rewrite.
  let summary = "";
  for (const { segment } of sentences.segment(intro)) {
    if (summary && summary.length + segment.trimEnd().length > 160) break;
    summary += segment;
  }
  return summary.trimEnd();
}
