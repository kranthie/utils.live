import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to extract phone numbers from"),
});

const outputSchema = z.object({
  phones: z.array(z.string()).describe("Extracted phone numbers"),
  count: z.number().describe("Number of phones found"),
  unique: z.array(z.string()).describe("Unique phone numbers"),
  normalized: z.array(z.string()).describe("Normalized (digits only)"),
});

const optionsSchema = z.object({
  unique: z.boolean().default(true).describe("Return only unique numbers"),
  normalize: z.boolean().default(false).describe("Return normalized numbers"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

// Match each source span once. Prefer complete common formats before the
// general digit-group pattern, and never join numbers across line breaks.
const PHONE_PATTERN =
  /(?<!\d)(?:(?:\+?1[-. ]?)?\(?\d{3}\)?[-. ]?\d{3}[-. ]?\d{4}|\+?\(?\d(?:[.) -]{0,2}\(?\d){6,14})(?!\d)/g;

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

/**
 * Extracts phone numbers from text.
 */
function execute(input: Input, options?: Options): Output {
  const uniqueOnly = options?.unique ?? true;
  const normalize = options?.normalize ?? false;

  const occurrences = input.input.match(PHONE_PATTERN) ?? [];
  const byDigits = new Map<string, string>();
  for (const phone of occurrences) {
    const digits = normalizePhone(phone);
    if (!byDigits.has(digits)) byDigits.set(digits, phone);
  }
  const unique = Array.from(byDigits.values());
  const normalized = Array.from(byDigits.keys());
  let phones = uniqueOnly ? unique : occurrences;

  if (normalize) {
    phones = phones.map(normalizePhone);
  }

  return {
    phones,
    count: phones.length,
    unique,
    normalized,
  };
}

/**
 * Phone Extractor tool.
 * Extracts phone numbers from text.
 */
export const phoneExtractor = defineTool({
  meta: {
    id: "text/phone-extractor",
    name: "Phone Extractor",
    description:
      "Free online phone number extractor — find and extract phone numbers from text instantly in your browser. No data is stored. Recognizes US, international, and plain-digit formats with optional normalization.",
    category: "text",
    subgroup: "Extraction",
    tier: ToolTier.CLIENT,
    keywords: ["phone", "extract", "number", "telephone", "mobile"],
    examples: [
      {
        title: "Extract phone numbers from text",
        description: "Find phone numbers in various formats",
        input: "Call us at (555) 123-4567 or 555.987.6543 for support.",
        output:
          '{\n  "phones": [\n    "(555) 123-4567",\n    "555.987.6543"\n  ],\n  "count": 2,\n  "unique": [\n    "(555) 123-4567",\n    "555.987.6543"\n  ],\n  "normalized": [\n    "5551234567",\n    "5559876543"\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
