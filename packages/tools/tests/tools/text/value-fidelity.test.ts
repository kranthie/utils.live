import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { findReplace } from "../../../src/tools/text/find-replace";
import { wordFrequency } from "../../../src/tools/text/word-frequency";
import { keywordExtractor } from "../../../src/tools/text/keyword-extractor";
import { numberExtractor } from "../../../src/tools/text/number-extractor";
import { textWrapper } from "../../../src/tools/text/text-wrapper";

describe("Text extraction and Unicode fidelity", () => {
  it("replaces the first Unicode code point without leaving a partial emoji", async () => {
    expect(
      await executeTool(
        findReplace,
        { input: "💡on", find: ".", replace: "X" },
        { useRegex: true, replaceAll: false }
      )
    ).toMatchObject({
      success: true,
      data: { output: "Xon", matches: ["💡"], replacements: 1 },
    });
  });
  it("matches Unicode properties even without the whole-word switch", async () => {
    expect(
      await executeTool(
        findReplace,
        { input: "東京!123", find: "\\p{L}+", replace: "City" },
        { useRegex: true }
      )
    ).toMatchObject({
      success: true,
      data: { output: "City!123", matches: ["東京"], replacements: 1 },
    });
  });
  it("filters and ranks supplementary letters and attached marks as whole graphemes", async () => {
    const input = "𐐀 कू AB 東京";
    expect(
      await executeTool(wordFrequency, { input }, { minLength: 2 })
    ).toMatchObject({
      success: true,
      data: { totalWords: 2, frequencies: [{ word: "ab" }, { word: "東京" }] },
    });
    expect(
      await executeTool(keywordExtractor, { input }, { minLength: 2 })
    ).toMatchObject({
      success: true,
      data: {
        keywords: [
          { word: "ab", score: 1 },
          { word: "東京", score: 1 },
        ],
      },
    });
    expect(
      await executeTool(keywordExtractor, { input: "𐐀𐐀 AB" }, { minLength: 2 })
    ).toMatchObject({
      success: true,
      data: {
        keywords: [
          { word: "𐐨𐐨", score: 1 },
          { word: "ab", score: 1 },
        ],
      },
    });
  });
  it("preserves a paragraph separated by a whitespace-only Windows line", async () => {
    expect(
      await executeTool(textWrapper, { input: "One\r\n \t\r\nTwo" })
    ).toMatchObject({
      success: true,
      data: { output: "One\n\nTwo", lineCount: 3 },
    });
  });
  it.each([
    "Order 9007199254740993",
    "-9007199254740993",
    "1e-500",
    "9007199254740991 2",
  ])(
    "reports an out-of-range number instead of silently changing %s",
    async (input) => {
      const result = await executeTool(numberExtractor, { input });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.message).toContain("range");
    }
  );
  it("shifts percentages before conversion without adding a rounding digit", async () => {
    expect(
      await executeTool(
        numberExtractor,
        { input: "9.95%, 1.2e2%, 0.00%, -1e500" },
        { includeNegative: false, includePercentages: true }
      )
    ).toMatchObject({
      success: true,
      data: { numbers: [0.0995, 1.2, 0] },
    });
  });
});
