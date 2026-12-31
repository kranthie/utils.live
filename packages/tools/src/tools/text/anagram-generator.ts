import { z } from "zod";
import { graphemes } from "./graphemes";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { TEXT_EMPTY_INPUT } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("Word or phrase to generate anagrams from"),
});

const optionsSchema = z.object({
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe("Maximum anagrams"),
  minLength: z
    .number()
    .int()
    .min(1)
    .max(10)
    .default(2)
    .describe("Minimum word length"),
});

const outputSchema = z.object({
  anagrams: z.array(z.string()).describe("Generated anagrams"),
  totalPossible: z
    .number()
    .describe("Distinct permutations excluding the original"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Shuffle array using Fisher-Yates algorithm.
 */
function shuffle<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** Count distinct permutations, dividing out repeated letters. */
function permutations(letters: string[]): number {
  let count = 1;
  const seen = new Map<string, number>();
  letters.forEach((letter, i) => {
    const repetitions = (seen.get(letter) ?? 0) + 1;
    seen.set(letter, repetitions);
    count = (count * (i + 1)) / repetitions;
  });
  return count;
}

/**
 * Generates anagrams of input text.
 */
function execute(input: Input, options?: Options): Output {
  const limit = options?.limit ?? 20;
  const minLength = options?.minLength ?? 2;

  const letters = graphemes(input.input.toLowerCase().normalize("NFC")).filter(
    (c) => /^\p{L}/u.test(c)
  );
  const cleaned = letters.join("");

  if (letters.length < minLength) {
    throw createToolError({
      code: TEXT_EMPTY_INPUT,
      message: `Input too short (min ${minLength} letters)`,
    });
  }

  if (letters.length > 10) {
    throw createToolError({
      code: TEXT_EMPTY_INPUT,
      message: "Input too long (max 10 letters for performance)",
    });
  }

  const totalPossible = permutations(letters) - 1;
  const target = Math.min(totalPossible, limit);
  const anagrams = new Set<string>();
  const maxAttempts = target * 100;

  for (let i = 0; i < maxAttempts && anagrams.size < target; i++) {
    const shuffled = shuffle(letters).join("");
    if (shuffled !== cleaned) {
      anagrams.add(shuffled);
    }
  }

  return {
    anagrams: Array.from(anagrams),
    totalPossible,
  };
}

/**
 * Anagram Generator tool.
 * Generates anagram permutations of input text.
 */
export const anagramGenerator = defineTool({
  meta: {
    id: "text/anagram-generator",
    name: "Letter Shuffler",
    description:
      "Free online letter shuffler — randomly rearrange letters in a word or phrase instantly in your browser. No data is stored. Generates permutations with configurable limit and minimum length.",
    category: "text",
    subgroup: "Extraction",
    tier: ToolTier.CLIENT,
    keywords: [
      "text",
      "letter",
      "shuffle",
      "anagram",
      "permutation",
      "rearrange",
    ],
    examples: [
      {
        title: "Shuffle a word",
        description: "Generate letter permutations of a short word",
        input: "listen",
        outputKind: "variable",
        output:
          '{\n  "anagrams": [\n    "lesint",\n    "iletsn",\n    "iltesn",\n    "lisnte",\n    "stnlei",\n    "ntslei",\n    "ltnsie",\n    "nitlse",\n    "tsinle",\n    "setnil",\n    "iltens",\n    "tneils",\n    "slinet",\n    "stlein",\n    "sntlie",\n    "tilsen",\n    "ensilt",\n    "selint",\n    "stilne",\n    "iletns"\n  ],\n  "totalPossible": 719\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
