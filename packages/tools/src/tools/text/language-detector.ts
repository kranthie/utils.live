import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to detect language"),
});

const outputSchema = z.object({
  detected: z.string().describe("Detected language code"),
  language: z.string().describe("Language name"),
  confidence: z.number().describe("Confidence score 0-100"),
  alternatives: z
    .array(
      z.object({
        code: z.string(),
        language: z.string(),
        confidence: z.number(),
      })
    )
    .describe("Alternative language matches"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

// Common trigrams for major languages
const LANGUAGE_PROFILES: Record<
  string,
  { name: string; trigrams: Set<string> }
> = {
  en: {
    name: "English",
    trigrams: new Set([
      "the",
      "and",
      "ing",
      "ion",
      "tio",
      "ent",
      "for",
      "tha",
      "thi",
      "her",
      "ere",
    ]),
  },
  es: {
    name: "Spanish",
    trigrams: new Set([
      "que",
      "los",
      "las",
      "ión",
      "ent",
      "del",
      "con",
      "ado",
      "est",
      "ara",
    ]),
  },
  fr: {
    name: "French",
    trigrams: new Set([
      "les",
      "des",
      "que",
      "ent",
      "ait",
      "est",
      "par",
      "ous",
      "ion",
      "tio",
    ]),
  },
  de: {
    name: "German",
    trigrams: new Set([
      "der",
      "die",
      "und",
      "ein",
      "sch",
      "ich",
      "den",
      "cht",
      "ung",
      "gen",
    ]),
  },
  it: {
    name: "Italian",
    trigrams: new Set([
      "che",
      "del",
      "ion",
      "ell",
      "per",
      "ent",
      "zio",
      "lla",
      "con",
      "gli",
    ]),
  },
  pt: {
    name: "Portuguese",
    trigrams: new Set([
      "que",
      "ção",
      "ent",
      "dos",
      "ade",
      "par",
      "est",
      "com",
      "ões",
      "nto",
    ]),
  },
  nl: {
    name: "Dutch",
    trigrams: new Set([
      "van",
      "een",
      "het",
      "den",
      "aan",
      "oor",
      "ver",
      "ing",
      "ijk",
      "aar",
    ]),
  },
  ru: {
    name: "Russian",
    trigrams: new Set([
      "ост",
      "про",
      "ени",
      "ого",
      "ать",
      "ния",
      "при",
      "ста",
      "ной",
      "тор",
    ]),
  },
  zh: {
    name: "Chinese",
    trigrams: new Set([
      "的是",
      "不是",
      "我们",
      "他们",
      "这是",
      "什么",
      "可以",
      "没有",
      "一个",
      "就是",
    ]),
  },
  ja: {
    name: "Japanese",
    trigrams: new Set([
      "する",
      "です",
      "ます",
      "して",
      "した",
      "から",
      "ない",
      "この",
      "その",
      "あり",
    ]),
  },
};

/** Chinese and Japanese profiles contain two-character sequences. */
function execute(input: Input): Output {
  const text = input.input.toLowerCase().normalize("NFC").replace(/\s+/g, " ");
  const scores = Object.entries(LANGUAGE_PROFILES).map(([code, profile]) => ({
    code,
    language: profile.name,
    hits: 0,
    score: 0,
    profile,
  }));

  for (const width of [2, 3]) {
    const profiles = scores.filter(
      ({ code }) => (code === "ja" || code === "zh") === (width === 2)
    );
    let total = 0;
    for (let i = 0; i <= text.length - width; i++) {
      if (text[i] === " " || text[i + width - 1] === " ") continue;
      total++;
      const fragment = text.slice(i, i + width);
      for (const candidate of profiles) {
        if (candidate.profile.trigrams.has(fragment)) candidate.hits++;
      }
    }
    for (const candidate of profiles) {
      candidate.score = total
        ? Math.round((candidate.hits / total) * 1000) / 10
        : 0;
    }
  }

  scores.sort((a, b) => b.score - a.score);
  const best = scores[0]!;
  const uncertain = best.hits < 2 || best.score === scores[1]?.score;
  const confidence = (score: number): number =>
    Math.min(Math.round(score * 5), 100);
  const alternatives = uncertain
    ? scores.filter((candidate) => candidate.hits)
    : scores.slice(1);
  return {
    detected: uncertain ? "unknown" : best.code,
    language: uncertain ? "Unknown" : best.language,
    confidence: uncertain ? 0 : confidence(best.score),
    alternatives: alternatives.slice(0, 3).map((s) => ({
      code: s.code,
      language: s.language,
      confidence: confidence(s.score),
    })),
  };
}

/**
 * Language Detector tool.
 * Detects the language of text using trigram analysis.
 */
export const languageDetector = defineTool({
  meta: {
    id: "text/language-detector",
    name: "Language Detector",
    description:
      "Free online language detector — identify the language of any text using trigram analysis instantly in your browser. No data is stored. Supports English, Spanish, French, German, Italian, Portuguese, Dutch, Russian, Chinese, and Japanese.",
    category: "text",
    subgroup: "Extraction",
    tier: ToolTier.CLIENT,
    keywords: ["text", "language", "detect", "identify", "locale"],
    examples: [
      {
        title: "Detect English text",
        description: "Identify the language of an English sentence",
        input: "The quick brown fox jumps over the lazy dog in the garden.",
        output:
          '{\n  "detected": "en",\n  "language": "English",\n  "confidence": 44,\n  "alternatives": [\n    {\n      "code": "nl",\n      "language": "Dutch",\n      "confidence": 30\n    },\n    {\n      "code": "de",\n      "language": "German",\n      "confidence": 15\n    },\n    {\n      "code": "es",\n      "language": "Spanish",\n      "confidence": 0\n    }\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
