/**
 * Tool Search Library
 *
 * Provides fuzzy search functionality for tools with scoring.
 */

import { parseUnitQuery, type UnitQuery } from "./tools/unit-query";

interface Tool {
  id: string;
  name: string;
  description: string;
  category: string;
  keywords: string[];
  icon: string;
}

interface SearchResult<T extends Tool = Tool> {
  tool: T;
  matchType: "name" | "description" | "keyword";
  matchScore: number;
  conversion?: UnitQuery;
}

interface SearchOptions {
  /**
   * Maximum number of results to return
   * @default 20
   */
  limit?: number;
  /**
   * Minimum score threshold (0-1)
   * @default 0.1
   */
  minScore?: number;
  /**
   * Category filter
   */
  category?: string;
}

/**
 * Calculate the Levenshtein distance between two strings
 */
function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= a.length; j++) {
    matrix[0]![j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i]![j] = matrix[i - 1]![j - 1]!;
      } else {
        matrix[i]![j] = Math.min(
          matrix[i - 1]![j - 1]! + 1,
          matrix[i]![j - 1]! + 1,
          matrix[i - 1]![j]! + 1
        );
      }
    }
  }

  return matrix[b.length]![a.length]!;
}

// Everyday task phrases supplement registry names and keywords on all search surfaces.
const taskPhrases: Readonly<Record<string, string[]>> = {
  "datetime/cron-next-runs": ["next cron run", "when will my cron job run"],
  "datetime/cron-to-english": ["explain a cron schedule"],
  "datetime/timezone-converter": ["convert time between cities"],
  "image/exif-remover": [
    "remove photo location",
    "strip GPS metadata from a picture",
  ],
  "image/exif-reader": ["read photo metadata", "inspect camera settings"],
  "json/path-query": ["extract a field from JSON", "get nested JSON value"],
  "json/formatter": ["pretty print JSON", "indent JSON"],
  "json/tree-viewer": [
    "JSON explorer",
    "search nested JSON",
    "copy a JSON pointer",
    "visualize JSON as a tree",
  ],
  "json/diff": ["compare two JSON responses"],
  "json/to-csv": ["export JSON records to CSV", "turn JSON into a spreadsheet"],
  "csv/to-json": ["convert spreadsheet rows to JSON"],
  "csv/filter": ["filter spreadsheet rows"],
  "encoding/charset-detector": ["detect text file encoding"],
  "encoding/base64-encode": ["encode a file as base64"],
  "encoding/base64-decode": ["decode base64 to a file"],
  "math/prime-checker": ["is this number prime"],
  "math/prime-factorization": [
    "find the prime factors of a number",
    "factor tree",
    "prime decomposition",
  ],
  "web/sri-hash-generator": [
    "verify a stylesheet integrity hash",
    "generate a script integrity hash",
  ],
  "diagram/url-qr-code": ["make a QR code for a link"],
  "regex/regex-tester": [
    "test a regular expression",
    "highlight regex matches",
    "inspect regex capture groups",
  ],
  "text/url-extractor": ["extract links from text"],
};

const fillerWords = new Set([
  "a",
  "an",
  "the",
  "my",
  "of",
  "for",
  "in",
  "as",
  "from",
  "to",
  "will",
  "is",
  "this",
  "two",
  "find",
  "i",
  "how",
  "do",
  "can",
  "when",
]);

function words(text: string): string[] {
  return text.match(/[\p{L}\p{N}]+/gu) ?? [];
}

function searchTerms(text: string): string[] {
  return words(text).filter((word) => !fillerWords.has(word));
}

// People mix verbs and nouns from different descriptions of the same job.
const taskVocabulary = new Map(
  Object.entries(taskPhrases).map(([id, phrases]) => [
    id,
    new Set(searchTerms(phrases.join(" ").toLowerCase())),
  ])
);

function fieldScore(query: string, terms: string[], field: string): number {
  const target = field.toLowerCase();
  if (target === query) return 1;
  if (target.startsWith(query))
    return 0.9 + (0.09 * query.length) / target.length;
  const position = target.indexOf(query);
  if (position !== -1) return 0.8 - (0.1 * position) / target.length;

  if (terms.length > 1) {
    const targetTerms = searchTerms(target);
    if (
      terms.every((term) =>
        targetTerms.some(
          (word) => word === term || (term.length >= 3 && word.startsWith(term))
        )
      )
    ) {
      return 0.75 + 0.1 * Math.min(1, terms.length / targetTerms.length);
    }
  }
  return 0;
}

/** Keep close misspellings discoverable without comparing queries with whole descriptions. */
function typoScore(query: string, target: string): number {
  if (
    query.length < 3 ||
    query.length > 48 ||
    Math.abs(query.length - target.length) > 2
  )
    return 0;
  const distance = levenshteinDistance(query, target.toLowerCase());
  return distance <= (query.length >= 7 ? 2 : 1) ? 0.45 - 0.05 * distance : 0;
}

export function searchTools<T extends Tool>(
  tools: T[],
  query: string,
  options: SearchOptions = {}
): SearchResult<T>[] {
  const { limit = 20, minScore = 0.1, category } = options;
  const phrase = query.trim().toLowerCase().replace(/\s+/g, " ");
  const candidates = category
    ? tools.filter((tool) => tool.category === category)
    : tools;
  if (!phrase) {
    return candidates
      .slice(0, limit)
      .map((tool) => ({ tool, matchType: "name", matchScore: 1 }));
  }

  const measure = parseUnitQuery(query);
  if (measure) {
    const tool = candidates.find(
      (candidate) => candidate.id === measure.destination
    );
    if (tool && limit > 0 && minScore <= 1)
      return [
        { tool, conversion: measure, matchType: "keyword", matchScore: 1 },
      ];
  }

  // A converter's source and destination are ordered, even when its other
  // search terms can match in any order (e.g. "make CSV from JSON").
  const conversion =
    /^(?:(?:convert|transform|turn|export|make) )?(.+?) (to|into|from) (.+)$/.exec(
      phrase
    );
  const converterName =
    conversion &&
    (conversion[2] === "from"
      ? conversion[3] + " to " + conversion[1]
      : conversion[1] + " to " + conversion[3]);
  const terms = searchTerms(phrase);
  const results: SearchResult<T>[] = [];
  for (const tool of candidates) {
    const nameScore = Math.max(
      converterName === tool.name.toLowerCase() ? 0.97 : 0,
      fieldScore(phrase, terms, tool.name),
      typoScore(phrase, tool.name)
    );
    const aliasScores = (taskPhrases[tool.id] ?? []).map(
      (alias) => fieldScore(phrase, terms, alias) * 0.98
    );
    const taskWords = taskVocabulary.get(tool.id);
    const combinedTaskScore =
      taskWords &&
      terms.length > 1 &&
      terms.every((term) => taskWords.has(term))
        ? 0.68
        : 0;
    const keywordScore = Math.max(
      combinedTaskScore,
      fieldScore(phrase, terms, tool.id) * 0.9,
      ...aliasScores,
      ...tool.keywords.map(
        (keyword) =>
          0.84 *
          Math.max(
            fieldScore(phrase, terms, keyword),
            typoScore(phrase, keyword)
          )
      )
    );
    const descriptionScore = fieldScore(phrase, terms, tool.description) * 0.65;
    const matchScore = Math.max(nameScore, keywordScore, descriptionScore);
    if (matchScore < minScore || matchScore === 0) continue;
    const matchType =
      matchScore === nameScore
        ? "name"
        : matchScore === keywordScore
          ? "keyword"
          : "description";
    results.push({ tool, matchType, matchScore });
  }
  return results.sort((a, b) => b.matchScore - a.matchScore).slice(0, limit);
}

/**
 * Group search results by category
 */
export function groupResultsByCategory(
  results: SearchResult[]
): Map<string, SearchResult[]> {
  const groups = new Map<string, SearchResult[]>();

  for (const result of results) {
    const category = result.tool.category;
    const group = groups.get(category) ?? [];
    group.push(result);
    groups.set(category, group);
  }

  return groups;
}

/**
 * Get search suggestions based on partial query
 */
export function getSearchSuggestions(
  tools: Tool[],
  query: string,
  limit: number = 5
): string[] {
  if (!query.trim()) return [];

  const lowerQuery = query.toLowerCase();
  const suggestions = new Set<string>();

  // Collect matching tool names
  for (const tool of tools) {
    if (tool.name.toLowerCase().startsWith(lowerQuery)) {
      suggestions.add(tool.name);
    }
    for (const keyword of tool.keywords) {
      if (keyword.toLowerCase().startsWith(lowerQuery)) {
        suggestions.add(keyword);
      }
    }
    if (suggestions.size >= limit) break;
  }

  return Array.from(suggestions).slice(0, limit);
}

/**
 * Highlight matching text in a string
 */
export function highlightMatch(text: string, query: string): string {
  if (!query) return text;

  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const index = lowerText.indexOf(lowerQuery);

  if (index === -1) return text;

  return (
    text.slice(0, index) +
    "<mark>" +
    text.slice(index, index + query.length) +
    "</mark>" +
    text.slice(index + query.length)
  );
}
