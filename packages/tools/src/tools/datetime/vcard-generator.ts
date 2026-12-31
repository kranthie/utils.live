import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { escapeText, serializeLines } from "./content-lines";

const inputSchema = z.object({
  firstName: z.string().default("John").describe("First name"),
  lastName: z.string().default("Doe").describe("Last name"),
  email: z.string().default("").describe("Email address"),
  phone: z.string().default("").describe("Phone number"),
  organization: z.string().default("").describe("Organization/company"),
  title: z.string().default("").describe("Job title"),
  address: z.string().default("").describe("Street address"),
  city: z.string().default("").describe("City"),
  state: z.string().default("").describe("State/province"),
  zip: z.string().default("").describe("ZIP/postal code"),
  country: z.string().default("").describe("Country"),
  website: z.string().default("").describe("Website URL"),
  note: z.string().default("").describe("Additional notes"),
});

const outputSchema = z.object({
  output: z.string().describe("vCard content"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  if (/[\n\r]/.test(input.website))
    throw new Error("The website must be a single line.");
  const lines: string[] = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeText(input.lastName)};${escapeText(input.firstName)};;;`,
    `FN:${escapeText([input.firstName, input.lastName].filter(Boolean).join(" "))}`,
  ];

  if (input.organization) lines.push(`ORG:${escapeText(input.organization)}`);
  if (input.title) lines.push(`TITLE:${escapeText(input.title)}`);
  if (input.email) lines.push(`EMAIL;TYPE=INTERNET:${escapeText(input.email)}`);
  if (input.phone) lines.push(`TEL;TYPE=CELL:${escapeText(input.phone)}`);

  if (
    input.address ||
    input.city ||
    input.state ||
    input.zip ||
    input.country
  ) {
    lines.push(
      `ADR;TYPE=HOME:;;${escapeText(input.address)};${escapeText(input.city)};${escapeText(input.state)};${escapeText(input.zip)};${escapeText(input.country)}`
    );
  }

  if (input.website) lines.push(`URL:${input.website}`);
  if (input.note) lines.push(`NOTE:${escapeText(input.note)}`);

  lines.push(`REV:${new Date().toISOString()}`);
  lines.push("END:VCARD");

  return { output: serializeLines(lines) };
}

// FIXME(category-mismatch): Tool belongs in 'communication' category, not 'datetime'. Tracked in DC-006.
export const vcardGenerator = defineTool({
  meta: {
    id: "datetime/vcard-generator",
    name: "vCard Generator",
    description:
      "Free online vCard generator — create vCard (.vcf) contact file content instantly in your browser. No data is stored. Supports name, email, phone, address, organization, and website fields.",
    category: "datetime",
    subgroup: "Calendar",
    tier: ToolTier.CLIENT,
    keywords: ["vcard", "vcf", "contact", "generate", "address book"],
    ui: { downloadFormat: "vcf" },
    examples: [
      {
        title: "Business Contact",
        description: "Generate a vCard for a business contact",
        input: {
          firstName: "Jane",
          lastName: "Smith",
          email: "jane.smith@example.com",
          phone: "+1-555-0123",
          organization: "Acme Corp",
          title: "Software Engineer",
          address: "",
          city: "San Francisco",
          state: "CA",
          zip: "94105",
          country: "US",
          website: "https://janesmith.dev",
          note: "",
        },
        outputKind: "variable",
        output:
          "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Smith;Jane;;;\r\nFN:Jane Smith\r\nORG:Acme Corp\r\nTITLE:Software Engineer\r\nEMAIL;TYPE=INTERNET:jane.smith@example.com\r\nTEL;TYPE=CELL:+1-555-0123\r\nADR;TYPE=HOME:;;;San Francisco;CA;94105;US\r\nURL:https://janesmith.dev\r\nREV:2026-01-15T12:00:00.000Z\r\nEND:VCARD",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
