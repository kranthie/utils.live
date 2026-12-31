import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { anagramGenerator } from "../../../src/tools/text/anagram-generator";
import { findReplace } from "../../../src/tools/text/find-replace";
import { hashtagExtractor } from "../../../src/tools/text/hashtag-extractor";
import { ipExtractor } from "../../../src/tools/text/ip-extractor";
import { keywordExtractor } from "../../../src/tools/text/keyword-extractor";
import { languageDetector } from "../../../src/tools/text/language-detector";
import { mentionExtractor } from "../../../src/tools/text/mention-extractor";
import { numberExtractor } from "../../../src/tools/text/number-extractor";
import { phoneExtractor } from "../../../src/tools/text/phone-extractor";
import { urlExtractor } from "../../../src/tools/text/url-extractor";
import { wordFrequency } from "../../../src/tools/text/word-frequency";

describe("Text extraction and replacement", () => {
  it("keeps literal replacement dollars and tests whole words outside ASCII", async () => {
    expect(
      await executeTool(
        findReplace,
        { input: "café décaféiné Café", find: "café", replace: "$& $$" },
        { caseSensitive: false, wholeWord: true }
      )
    ).toMatchObject({
      success: true,
      data: {
        output: "$& $$ décaféiné $& $$",
        matches: ["café", "Café"],
        replacements: 2,
      },
    });
  });

  it("counts only the full match when replacing one regex match", async () => {
    expect(
      await executeTool(
        findReplace,
        { input: "A1 B2", find: "([A-Z])(\\d)", replace: "$2-$1" },
        { useRegex: true, replaceAll: false }
      )
    ).toMatchObject({
      success: true,
      data: { output: "1-A B2", matches: ["A1"], replacements: 1 },
    });
  });

  it("extracts a signed percent once and keeps the order of equal raw values", async () => {
    expect(
      await executeTool(
        numberExtractor,
        { input: "25%, 25, -12.5 %, 25%" },
        { includePercentages: true }
      )
    ).toMatchObject({
      success: true,
      data: {
        numbers: [0.25, 25, -0.125, 0.25],
        integers: [25],
        floats: [0.25, -0.125, 0.25],
        sum: 25.375,
        count: 4,
      },
    });
  });

  it("skips excluded numeric tokens as a whole", async () => {
    expect(
      await executeTool(
        numberExtractor,
        { input: "-3 4.50 10 -0.5 .25 2e3" },
        { includeNegative: false, includeDecimals: false }
      )
    ).toMatchObject({
      success: true,
      data: { numbers: [10, 2000] },
    });
  });

  it("keeps IPv6 candidates intact, rejects invalid groups, and avoids double counting embedded IPv4", async () => {
    expect(
      await executeTool(ipExtractor, {
        input:
          "[2001:DB8::1]:443 192.0.2.10:80 ::1 ::ffff:192.0.2.1 2001::db8::1 ::: 1.2.3.4.5 :: 2001:db8::1",
      })
    ).toMatchObject({
      success: true,
      data: {
        ips: ["2001:db8::1", "192.0.2.10", "::1", "::ffff:192.0.2.1", "::"],
        ipv4: ["192.0.2.10"],
        count: 5,
      },
    });
  });

  it("returns source occurrences separately from unique phone numbers", async () => {
    expect(
      await executeTool(
        phoneExtractor,
        {
          input:
            "(555) 123-4567\n555.123.4567\n+44 20 7946 0958\n12345678901234567",
        },
        { unique: false }
      )
    ).toMatchObject({
      success: true,
      data: {
        phones: ["(555) 123-4567", "555.123.4567", "+44 20 7946 0958"],
        normalized: ["5551234567", "442079460958"],
        count: 3,
      },
    });
  });

  it("keeps balanced path parentheses, www occurrences and source order", async () => {
    expect(
      await executeTool(urlExtractor, {
        input:
          "www.example.com (https://www.example.com/docs/Test_(case)). WWW.example.com",
      })
    ).toMatchObject({
      success: true,
      data: {
        urls: [
          "www.example.com",
          "https://www.example.com/docs/Test_(case)",
          "WWW.example.com",
        ],
        domains: ["www.example.com"],
      },
    });
  });

  it("retains multilingual tags and avoids email domains in mentions", async () => {
    expect(
      await executeTool(mentionExtractor, {
        input: "team@example.org @नमस्ते @mía @one@two",
      })
    ).toMatchObject({
      success: true,
      data: { mentions: ["@नमस्ते", "@mía", "@one", "@two"] },
    });
    expect(
      await executeTool(hashtagExtractor, { input: "#東京 #Café #नया_दिन #2" })
    ).toMatchObject({
      success: true,
      data: { tags: ["東京", "Café", "नया_दिन"] },
    });
  });

  it("counts composed and decomposed accents together and keeps non-Latin tokens", async () => {
    const input = "Café cafe\u0301 東京 東京 — ---";
    expect(await executeTool(wordFrequency, { input })).toMatchObject({
      success: true,
      data: {
        totalWords: 4,
        uniqueWords: 2,
        frequencies: [
          { word: "café", count: 2 },
          { word: "東京", count: 2 },
        ],
      },
    });
    expect(
      await executeTool(keywordExtractor, { input }, { minLength: 2 })
    ).toMatchObject({
      success: true,
      data: {
        keywords: [
          { word: "café", count: 2 },
          { word: "東京", count: 2 },
        ],
      },
    });
  });

  it("counts the distinct rearrangements of repeated letters", async () => {
    const result = await executeTool<{
      totalPossible: number;
      anagrams: string[];
    }>(anagramGenerator, { input: "aab" });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.totalPossible).toBe(2);
    expect(result.data.anagrams.sort()).toEqual(["aba", "baa"]);
    expect(await executeTool(anagramGenerator, { input: "ééé" })).toMatchObject(
      { success: true, data: { totalPossible: 0, anagrams: [] } }
    );
  });

  it.each([
    ["12345", "unknown"],
    ["the", "unknown"],
    ["我们可以一起去旅行。", "zh"],
    ["この本はおすすめです。", "ja"],
  ])("recognizes evidence in %s", async (input, detected) => {
    expect(await executeTool(languageDetector, { input })).toMatchObject({
      success: true,
      data: { detected },
    });
  });
});
