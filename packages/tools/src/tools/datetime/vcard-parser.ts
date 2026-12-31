import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { decodeText, readRecords, splitComponents } from "./content-lines";

const inputSchema = z.object({
  input: z.string().describe("vCard (.vcf) file content"),
});

const outputSchema = z.object({
  output: z.string().describe("Parsed contact information"),
  contacts: z
    .array(
      z.object({
        name: z.string(),
        email: z.string(),
        phone: z.string(),
        organization: z.string(),
        title: z.string(),
      })
    )
    .describe("Parsed contacts"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const content = input.input.trim();
  if (!content) throw new Error("Input cannot be empty");

  const contacts = readRecords(content, "VCARD").map((fields) => {
    let name = "";
    let organization = "";
    let title = "";
    const emails: string[] = [];
    const phones: string[] = [];
    for (const field of fields) {
      const value = decodeText(field.value);
      if (field.name === "FN" && value) name = value;
      else if (field.name === "N" && !name) {
        const [family, given, middle, prefix, suffix] = splitComponents(
          field.value
        );
        name = [prefix, given, middle, family, suffix]
          .filter(Boolean)
          .join(" ");
      } else if (field.name === "EMAIL" && value) emails.push(value);
      else if (field.name === "TEL" && value) phones.push(value);
      else if (field.name === "ORG")
        organization = splitComponents(field.value).join(" / ");
      else if (field.name === "TITLE") title = value;
    }
    return {
      name,
      email: emails.join(", "),
      phone: phones.join(", "),
      organization,
      title,
    };
  });

  const outputLines: string[] = [];
  outputLines.push(`Found ${contacts.length} contact(s)`);
  outputLines.push("");

  for (const contact of contacts) {
    outputLines.push(`Name: ${contact.name || "(unnamed)"}`);
    if (contact.email) outputLines.push(`Email: ${contact.email}`);
    if (contact.phone) outputLines.push(`Phone: ${contact.phone}`);
    if (contact.organization)
      outputLines.push(`Organization: ${contact.organization}`);
    if (contact.title) outputLines.push(`Title: ${contact.title}`);
    outputLines.push("");
  }

  return { output: outputLines.join("\n"), contacts };
}

// FIXME(category-mismatch): Tool belongs in 'communication' category, not 'datetime'. Tracked in DC-006.
export const vcardParser = defineTool({
  meta: {
    id: "datetime/vcard-parser",
    name: "vCard Parser",
    description:
      "Free online vCard parser — parse vCard (.vcf) contact file content into structured data instantly in your browser. No data is stored. Extracts name, email, phone, organization, and title.",
    category: "datetime",
    subgroup: "Calendar",
    tier: ToolTier.CLIENT,
    keywords: ["vcard", "vcf", "parse", "contact", "address book"],
    examples: [
      {
        title: "Parse vCard",
        description: "Parse a vCard file to extract contact information",
        input:
          "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Smith;Jane;;;\r\nFN:Jane Smith\r\nEMAIL;TYPE=INTERNET:jane@example.com\r\nTEL;TYPE=CELL:+1-555-0123\r\nORG:Acme Corp\r\nTITLE:Engineer\r\nEND:VCARD",
        output:
          "Found 1 contact(s)\n\nName: Jane Smith\nEmail: jane@example.com\nPhone: +1-555-0123\nOrganization: Acme Corp\nTitle: Engineer\n",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
