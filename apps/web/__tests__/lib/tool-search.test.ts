import { describe, it, expect } from "vitest";
import { getSearchTools } from "@/lib/search-data";
import en from "@/messages/en.json";
import {
  searchTools,
  groupResultsByCategory,
  getSearchSuggestions,
  highlightMatch,
} from "@/lib/tool-search";

const SAMPLE_TOOLS = [
  {
    id: "json/formatter",
    name: "JSON Formatter",
    description: "Format and prettify JSON with configurable indentation",
    category: "json",
    keywords: ["json", "format", "prettify", "indent"],
    icon: "{ }",
  },
  {
    id: "json/validator",
    name: "JSON Validator",
    description: "Validate JSON syntax and get detailed error information",
    category: "json",
    keywords: ["json", "validate", "check", "syntax"],
    icon: "{ }",
  },
  {
    id: "yaml/formatter",
    name: "YAML Formatter",
    description: "Format and prettify YAML files",
    category: "yaml",
    keywords: ["yaml", "format", "prettify"],
    icon: "Y",
  },
  {
    id: "text/word-counter",
    name: "Word Counter",
    description: "Count words, characters, sentences, and paragraphs",
    category: "text",
    keywords: ["word", "count", "character", "length"],
    icon: "T",
  },
];

describe("searchTools", () => {
  it("should return matching tools by name", () => {
    const results = searchTools(SAMPLE_TOOLS, "JSON Formatter");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]!.tool.id).toBe("json/formatter");
  });

  it("should return matching tools by keyword", () => {
    const results = searchTools(SAMPLE_TOOLS, "prettify");
    expect(results.length).toBeGreaterThan(0);
    const ids = results.map((r) => r.tool.id);
    expect(ids).toContain("json/formatter");
  });

  it("should return matching tools by description", () => {
    const results = searchTools(SAMPLE_TOOLS, "indentation");
    expect(results.length).toBeGreaterThan(0);
  });

  it("should return all tools when query is empty", () => {
    const results = searchTools(SAMPLE_TOOLS, "");
    expect(results.length).toBe(SAMPLE_TOOLS.length);
  });

  it("should respect limit option", () => {
    const results = searchTools(SAMPLE_TOOLS, "", { limit: 2 });
    expect(results.length).toBe(2);
  });

  it("should filter by category", () => {
    const results = searchTools(SAMPLE_TOOLS, "", { category: "json" });
    expect(results.every((r) => r.tool.category === "json")).toBe(true);
  });

  it("should sort results by score descending", () => {
    const results = searchTools(SAMPLE_TOOLS, "format");
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1]!.matchScore).toBeGreaterThanOrEqual(
        results[i]!.matchScore
      );
    }
  });

  it("should return empty array for non-matching query", () => {
    const results = searchTools(SAMPLE_TOOLS, "zzzznonexistent", {
      minScore: 0.5,
    });
    expect(results.length).toBe(0);
  });
});

// The palette and directory display localized metadata over the registry keywords.
const englishMetadata: Record<
  string,
  Record<string, { name: string; description: string }>
> = en.toolMeta;
const catalog = getSearchTools().map((tool) => {
  const [category, slug] = tool.id.split("/");
  return { ...tool, ...englishMetadata[category!]?.[slug!] };
});

describe("task searches against the English catalog", () => {
  it.each([
    ["find the next cron run", "datetime/cron-next-runs"],
    ["when is my next cron run", "datetime/cron-next-runs"],
    ["remove photo metadata", "image/exif-remover"],
    ["remove GPS from my photo", "image/exif-remover"],
    ["strip metadata from photo", "image/exif-remover"],
    ["next cron run", "datetime/cron-next-runs"],
    ["cron run next", "datetime/cron-next-runs"],
    ["when will my cron job run", "datetime/cron-next-runs"],
    ["explain cron schedule", "datetime/cron-to-english"],
    ["convert time between cities", "datetime/timezone-converter"],
    ["remove photo location", "image/exif-remover"],
    ["location remove photo", "image/exif-remover"],
    ["strip GPS from a picture", "image/exif-remover"],
    ["read photo metadata", "image/exif-reader"],
    ["inspect camera settings", "image/exif-reader"],
    ["extract a field from JSON", "json/path-query"],
    ["JSON field extract", "json/path-query"],
    ["get a nested JSON value", "json/path-query"],
    ["pretty print JSON", "json/formatter"],
    ["indent my JSON", "json/formatter"],
    ["compare JSON responses", "json/diff"],
    ["export JSON records to CSV", "json/to-csv"],
    ["convert spreadsheet rows to JSON", "csv/to-json"],
    ["filter rows in a spreadsheet", "csv/filter"],
    ["detect file encoding", "encoding/charset-detector"],
    ["encode a file as base64", "encoding/base64-encode"],
    ["decode base64 to a file", "encoding/base64-decode"],
    ["is this number prime", "math/prime-checker"],
    ["find prime factors", "math/prime-factorization"],
    ["factor tree", "math/prime-factorization"],
    ["JSON explorer", "json/tree-viewer"],
    ["copy a JSON pointer", "json/tree-viewer"],
    ["inspect regex capture groups", "regex/regex-tester"],
    ["verify stylesheet integrity", "web/sri-hash-generator"],
    ["generate script integrity hash", "web/sri-hash-generator"],
    ["make QR code for a link", "diagram/url-qr-code"],
    ["test regular expression", "regex/regex-tester"],
    ["extract links from text", "text/url-extractor"],
    ["JSON Formatter", "json/formatter"],
  ])("places %s in the top three", (query, expected) => {
    expect(
      searchTools(catalog, query, { limit: 3 }).map((r) => r.tool.id)
    ).toContain(expected);
  });
  it("distinguishes schema documents from data in search and registry names", () => {
    const schema = "json/json-schema-validator-api";
    const data = "json/json-schema-validator-tool";
    const results = searchTools(catalog, "JSON Schema Validator", { limit: 2 });
    expect(results.map(({ tool }) => tool.id)).toEqual(
      expect.arrayContaining([schema, data])
    );
    expect(results[0]!.tool.name).not.toBe(results[1]!.tool.name);
    for (const { tool } of results) {
      expect(getSearchTools().find((item) => item.id === tool.id)?.name).toBe(
        tool.name
      );
    }
    expect(searchTools(catalog, "check JSON schema")[0]?.tool.id).toBe(schema);
    expect(searchTools(catalog, "JSON data validator")[0]?.tool.id).toBe(data);
    expect(
      searchTools(catalog, "validate JSON against a schema")[0]?.tool.id
    ).toBe(data);
  });
  it("preserves converter direction and exact-name ranking", () => {
    for (const [query, id] of [
      ["CSV to JSON", "csv/to-json"],
      ["convert CSV to JSON", "csv/to-json"],
      ["convert JSON to CSV", "json/to-csv"],
      ["make JSON from CSV", "csv/to-json"],
      ["CSV from JSON", "json/to-csv"],
      ["JSON to CSV", "json/to-csv"],
      ["JSON Formatter", "json/formatter"],
    ]) {
      expect(searchTools(catalog, query!)[0]?.tool.id).toBe(id);
    }
  });
  it("does not mix unrelated tasks or search outside the category filter", () => {
    expect(searchTools(catalog, "remove photo cron")).toEqual([]);
    expect(
      searchTools(catalog, "extract a field from JSON", { category: "image" })
    ).toEqual([]);
  });
});

describe("groupResultsByCategory", () => {
  it("should group results by category", () => {
    const results = searchTools(SAMPLE_TOOLS, "format");
    const groups = groupResultsByCategory(results);

    expect(groups.has("json")).toBe(true);
    expect(groups.has("yaml")).toBe(true);
  });

  it("should handle empty results", () => {
    const groups = groupResultsByCategory([]);
    expect(groups.size).toBe(0);
  });
});

describe("getSearchSuggestions", () => {
  it("should return matching tool names", () => {
    const suggestions = getSearchSuggestions(SAMPLE_TOOLS, "JSON");
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.every((s) => s.toLowerCase().startsWith("json"))).toBe(
      true
    );
  });

  it("should return matching keywords", () => {
    const suggestions = getSearchSuggestions(SAMPLE_TOOLS, "form");
    expect(suggestions).toContain("format");
  });

  it("should respect limit", () => {
    const suggestions = getSearchSuggestions(SAMPLE_TOOLS, "j", 1);
    expect(suggestions.length).toBeLessThanOrEqual(1);
  });

  it("should return empty for empty query", () => {
    expect(getSearchSuggestions(SAMPLE_TOOLS, "")).toEqual([]);
  });
});

describe("highlightMatch", () => {
  it("should wrap matching text in mark tags", () => {
    expect(highlightMatch("JSON Formatter", "JSON")).toBe(
      "<mark>JSON</mark> Formatter"
    );
  });

  it("should be case insensitive", () => {
    expect(highlightMatch("JSON Formatter", "json")).toBe(
      "<mark>JSON</mark> Formatter"
    );
  });

  it("should return original text when no match", () => {
    expect(highlightMatch("JSON Formatter", "xyz")).toBe("JSON Formatter");
  });

  it("should return original text when query is empty", () => {
    expect(highlightMatch("JSON Formatter", "")).toBe("JSON Formatter");
  });
});
