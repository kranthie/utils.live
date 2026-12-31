import { z } from "zod";
import { graphemes } from "./graphemes";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to truncate"),
});

const outputSchema = z.object({
  output: z.string().describe("Truncated text"),
  truncated: z.boolean().describe("Whether text was truncated"),
  originalLength: z.number().describe("Original length"),
  resultLength: z.number().describe("Result length"),
});

const optionsSchema = z.object({
  maxLength: z.number().int().min(1).default(100).describe("Maximum length"),
  unit: z
    .enum(["graphemes", "utf8"])
    .default("graphemes")
    .describe("Count visible characters or UTF-8 bytes"),
  suffix: z.string().default("...").describe("Suffix to add when truncated"),
  preserveWords: z.boolean().default(true).describe("Preserve word boundaries"),
  position: z
    .enum(["end", "middle", "start"])
    .default("end")
    .describe("Where to truncate"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

const utf8 = new TextEncoder();
function byteCount(character: string): number {
  return character.length === 1 && character.charCodeAt(0) < 128
    ? 1
    : utf8.encode(character).length;
}

/** Return the largest whole-character prefix or suffix that fits. */
function fit(
  characters: string[],
  budget: number,
  fromEnd: boolean,
  bytes: boolean,
  preserveWords: boolean
): { text: string; used: number } {
  let count = 0,
    used = 0;
  const at = (index: number): string =>
    characters[fromEnd ? characters.length - 1 - index : index]!;
  while (count < characters.length && used < budget) {
    const length = bytes ? byteCount(at(count)) : 1;
    if (used + length > budget) break;
    used += length;
    count++;
  }
  if (preserveWords && count && count < characters.length) {
    let boundary = count;
    while (boundary > 0 && !/^\s/u.test(at(boundary))) boundary--;
    while (boundary > 0 && /^\s/u.test(at(boundary - 1))) boundary--;
    // If no whole word fits, still show the available part of the word.
    if (boundary > 0) {
      while (count > boundary) {
        count--;
        used -= bytes ? byteCount(at(count)) : 1;
      }
    }
  }
  const text = fromEnd
    ? characters.slice(characters.length - count).join("")
    : characters.slice(0, count).join("");
  return { text, used };
}

function execute(input: Input, options?: Options): Output {
  const maxLength = options?.maxLength ?? 100;
  const suffix = options?.suffix ?? "...";
  const preserveWords = options?.preserveWords ?? true;
  const position = options?.position ?? "end";
  const bytes = options?.unit === "utf8";
  const characters = graphemes(input.input);
  const originalLength = bytes
    ? utf8.encode(input.input).length
    : characters.length;
  if (originalLength <= maxLength) {
    return {
      output: input.input,
      truncated: false,
      originalLength,
      resultLength: originalLength,
    };
  }

  const marker = graphemes(suffix);
  const available =
    maxLength - (bytes ? utf8.encode(suffix).length : marker.length);
  let output: string;
  if (available <= 0) {
    output = fit(marker, maxLength, false, bytes, false).text;
  } else {
    const prefixBudget =
      position === "middle"
        ? Math.ceil(available / 2)
        : position === "end"
          ? available
          : 0;
    const prefix = fit(characters, prefixBudget, false, bytes, preserveWords);
    const tail =
      position === "end"
        ? ""
        : fit(characters, available - prefix.used, true, bytes, preserveWords)
            .text;
    output = prefix.text + suffix + tail;
  }

  return {
    output,
    truncated: true,
    originalLength,
    resultLength: bytes ? utf8.encode(output).length : graphemes(output).length,
  };
}

/**
 * Text Truncator tool.
 * Smart truncation with ellipsis.
 */
export const textTruncator = defineTool({
  meta: {
    id: "text/truncator",
    name: "Text Truncator",
    description:
      "Free online text truncator — shorten text to a maximum length with ellipsis instantly in your browser. No data is stored. Supports word-boundary preservation and start/middle/end truncation positions.",
    category: "text",
    subgroup: "Transformation",
    tier: ToolTier.CLIENT,
    keywords: ["truncate", "shorten", "ellipsis", "limit", "length"],
    examples: [
      {
        title: "Truncate a long sentence",
        description: "Shorten text to a maximum length with ellipsis",
        input: "The quick brown fox jumps over the lazy dog in the garden",
        options: { maxLength: 22 },
        output: "The quick brown fox...",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
