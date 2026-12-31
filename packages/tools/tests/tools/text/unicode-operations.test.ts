import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { ngramGenerator } from "../../../src/tools/text/ngram-generator";
import { palindromeChecker } from "../../../src/tools/text/palindrome-checker";
import { textReverser } from "../../../src/tools/text/text-reverser";
import { textTrimmer } from "../../../src/tools/text/text-trimmer";
import { textTruncator } from "../../../src/tools/text/text-truncator";
import { textWrapper } from "../../../src/tools/text/text-wrapper";

describe("Unicode text operations", () => {
  it("shows an actual cut at the length chosen for the public example", async () => {
    const example = textTruncator.meta.examples![0]!;
    expect(
      await executeTool(
        textTruncator,
        { input: example.input },
        example.options
      )
    ).toMatchObject({
      success: true,
      data: { truncated: true, output: example.output, resultLength: 22 },
    });
  });

  it("reverses graphemes without separating accents, flags or joined emoji", async () => {
    expect(
      await executeTool(textReverser, { input: "e\u0301👩🏽‍🚀🇮🇳\r\nA" })
    ).toMatchObject({
      success: true,
      data: { characters: "A\r\n🇮🇳👩🏽‍🚀e\u0301" },
    });
  });

  it("retains non-Latin letters and symbols when skipping punctuation", async () => {
    expect(
      await executeTool(palindromeChecker, { input: "東京、車" })
    ).toMatchObject({
      success: true,
      data: { normalized: "東京車", reversed: "車京東", isPalindrome: false },
    });
    expect(
      await executeTool(palindromeChecker, { input: "É 👩🏽‍🚀 e\u0301!" })
    ).toMatchObject({
      success: true,
      data: { normalized: "é👩🏽‍🚀é", isPalindrome: true },
    });
  });

  it("counts overlapping character n-grams without partial emoji", async () => {
    expect(
      await executeTool(
        ngramGenerator,
        { input: "a🇮🇳a" },
        { type: "character", n: 2 }
      )
    ).toMatchObject({
      success: true,
      data: { totalNgrams: 2, ngrams: [{ ngram: "a🇮🇳" }, { ngram: "🇮🇳a" }] },
    });
  });

  it.each([
    ["middle", 4, "...", "A..."],
    ["middle", 6, "...", "A👩🏽‍🚀...Z"],
    ["start", 4, "…", "…e\u0301🇮🇳Z"],
    ["end", 3, "…", "A👩🏽‍🚀…"],
    ["end", 1, "🇮🇳..", "🇮🇳"],
  ])(
    "truncates at the %s within %i graphemes",
    async (position, maxLength, suffix, output) => {
      expect(
        await executeTool(
          textTruncator,
          { input: "A👩🏽‍🚀BCe\u0301🇮🇳Z" },
          { position, maxLength, suffix }
        )
      ).toMatchObject({
        success: true,
        data: {
          output,
          originalLength: 7,
          resultLength: maxLength,
          truncated: true,
        },
      });
    }
  );

  it("preserves complete words on either side of a cut", async () => {
    expect(
      await executeTool(
        textTruncator,
        { input: "Hello wonderful world" },
        { maxLength: 15 }
      )
    ).toMatchObject({
      success: true,
      data: { output: "Hello...", resultLength: 8 },
    });
    expect(
      await executeTool(
        textTruncator,
        { input: "Hello wonderful world" },
        { maxLength: 15, position: "start" }
      )
    ).toMatchObject({
      success: true,
      data: { output: "...world", resultLength: 8 },
    });
    expect(
      await executeTool(
        textTruncator,
        { input: "Hello wonderful world" },
        { maxLength: 8 }
      )
    ).toMatchObject({ success: true, data: { output: "Hello..." } });
  });

  it("counts UTF-8 bytes including the suffix without splitting a grapheme", async () => {
    expect(
      await executeTool(
        textTruncator,
        { input: "Aé日💡xyz" },
        { maxLength: 9, unit: "utf8", suffix: "…" }
      )
    ).toMatchObject({
      success: true,
      data: { output: "Aé日…", originalLength: 13, resultLength: 9 },
    });
    expect(
      await executeTool(
        textTruncator,
        { input: "Aé日💡xyz" },
        { maxLength: 2, unit: "utf8", suffix: "…" }
      )
    ).toMatchObject({
      success: true,
      data: { output: "", resultLength: 0 },
    });
    expect(
      await executeTool(
        textTruncator,
        { input: "💡abcdefg" },
        { maxLength: 7, unit: "utf8", position: "middle", suffix: "…" }
      )
    ).toMatchObject({
      success: true,
      data: { output: "…defg", resultLength: 7 },
    });
  });

  it("wraps long words by grapheme and recognizes Windows paragraph breaks", async () => {
    expect(
      await executeTool(
        textWrapper,
        { input: "123456789👩🏽‍🚀x\r\n\r\nnext" },
        { width: 10, breakWords: true }
      )
    ).toMatchObject({
      success: true,
      data: { output: "123456789👩🏽‍🚀\nx\n\nnext", lineCount: 4 },
    });
    expect(
      await executeTool(textWrapper, { input: "wide       gap" }, { width: 10 })
    ).toMatchObject({
      success: true,
      data: { output: "wide\ngap" },
    });
  });

  it("trims custom symbols as whole characters and counts blank input once", async () => {
    expect(
      await executeTool(
        textTrimmer,
        { input: "👩🏽‍🚀hello👩🏽‍🚀" },
        { characters: "👩🏽‍🚀" }
      )
    ).toMatchObject({
      success: true,
      data: {
        output: "hello",
        trimmedStart: 1,
        trimmedEnd: 1,
        totalTrimmed: 2,
      },
    });
    expect(await executeTool(textTrimmer, { input: "   " })).toMatchObject({
      success: true,
      data: { output: "", totalTrimmed: 3 },
    });
  });
});
