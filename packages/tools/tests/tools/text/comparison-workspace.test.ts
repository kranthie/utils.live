import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { textDiff } from "../../../src/tools/text/text-diff";
import { similarityScore } from "../../../src/tools/text/similarity-score";

describe("comparison workspaces", () => {
  it("reports whitespace-only changes unless expressly ignored", async () => {
    const input = { input1: "one  two", input2: "one two" };
    expect(await executeTool(textDiff, input)).toMatchObject({
      success: true,
      data: { identical: false },
    });
    expect(
      await executeTool(textDiff, input, { ignoreWhitespace: true })
    ).toMatchObject({ success: true, data: { identical: true } });
  });
  it("applies case sensitivity to the word scores as well as distance", async () => {
    const input = { input1: "A", input2: "a" };
    expect(
      await executeTool(similarityScore, input, { caseSensitive: true })
    ).toMatchObject({
      success: true,
      data: { cosine: 0, jaccard: 0, dice: 0 },
    });
    expect(
      await executeTool(similarityScore, input, { caseSensitive: false })
    ).toMatchObject({ success: true, data: { overallSimilarity: 100 } });
  });
  it("handles a localized edit in a very long input", async () => {
    const shared = "prefix ".repeat(14000);
    const input = {
      input1: shared + "kitten" + shared,
      input2: shared + "sitting" + shared,
    };
    expect(await executeTool(similarityScore, input)).toMatchObject({
      success: true,
      data: { levenshtein: { distance: 3 } },
    });
  });
  it("declines costly edit distances without giving estimates", async () => {
    const input = { input1: "a".repeat(9000), input2: "b".repeat(9000) };
    expect(await executeTool(similarityScore, input)).toMatchObject({
      success: false,
    });
  });
});
