import type { Category } from "../types";

/**
 * All 34 tool categories for the utils.live platform.
 * Categories are ordered by popularity/usage (most-used first).
 */
export const CATEGORIES: readonly Category[] = [
  {
    id: "json",
    name: "JSON Tools",
    description:
      "Format and validate JSON, compare documents, query nested fields or convert data to CSV, YAML and XML.",
    icon: "Braces",
    order: 1,
    slug: "json",
    group: "Data Formats",
  },
  {
    id: "encoding",
    name: "Encoding & Decoding",
    description:
      "Encode text and files with Base64, decode URL components or inspect a file’s encoding and byte-order mark.",
    icon: "Binary",
    order: 2,
    slug: "encoding",
    group: "Encoding & Security",
  },
  {
    id: "text",
    name: "Text Tools",
    description:
      "Compare text, sort and deduplicate lines, change case or count words and characters.",
    icon: "Type",
    order: 3,
    slug: "text",
    group: "Utility",
  },
  {
    id: "crypto",
    name: "Cryptography",
    description:
      "Calculate checksums and message hashes, generate an HMAC or inspect a certificate.",
    icon: "Lock",
    order: 4,
    slug: "crypto",
    group: "Encoding & Security",
  },
  {
    id: "jwt",
    name: "JWT & Tokens",
    description:
      "Inspect a JSON Web Token’s header and claims, check expiry times or build a sample payload.",
    icon: "Key",
    order: 5,
    slug: "jwt",
    group: "Developer Tools",
  },
  {
    id: "regex",
    name: "Regular Expressions",
    description:
      "Test patterns against one input or a suite of cases, inspect capture groups and preview replacements.",
    icon: "Regex",
    order: 6,
    slug: "regex",
    group: "Developer Tools",
  },
  {
    id: "color",
    name: "Color Tools",
    description:
      "Pick colors, convert between CSS formats, build palettes and check contrast.",
    icon: "Pipette",
    order: 7,
    slug: "color",
    group: "Visual & Media",
  },
  {
    id: "datetime",
    name: "Date & Time",
    description:
      "Convert Unix timestamps, compare dates and time zones or check when a cron job will run.",
    icon: "Clock",
    order: 8,
    slug: "datetime",
    group: "Utility",
  },
  {
    id: "identifiers",
    name: "Identifiers & IDs",
    description:
      "Generate UUIDs, ULIDs and other identifiers. Copy one value or download a batch.",
    icon: "Fingerprint",
    order: 9,
    slug: "identifiers",
    group: "Developer Tools",
  },
  {
    id: "diagram",
    name: "Diagrams & Visual",
    description:
      "Preview Mermaid diagrams, sketch a flowchart or export QR codes and barcodes.",
    icon: "GitBranch",
    order: 10,
    slug: "diagram",
    group: "Visual & Media",
  },
  {
    id: "html",
    name: "HTML Tools",
    description:
      "Format and validate HTML, preview a snippet or generate markup for a table or list.",
    icon: "Globe",
    order: 11,
    slug: "html",
    group: "Data Formats",
  },
  {
    id: "css",
    name: "CSS Tools",
    description:
      "Check a stylesheet, compare selector specificity or design gradients, shadows and layouts with live previews.",
    icon: "Palette",
    order: 12,
    slug: "css",
    group: "Data Formats",
  },
  {
    id: "code",
    name: "Code Formatting",
    description:
      "Format and minify code, inspect complexity or highlight a snippet for sharing.",
    icon: "FileCode",
    order: 13,
    slug: "code",
    group: "Developer Tools",
  },
  {
    id: "yaml",
    name: "YAML Tools",
    description:
      "Compare, merge and lint YAML documents, query a path or convert a configuration to JSON.",
    icon: "FileCode2",
    order: 14,
    slug: "yaml",
    group: "Data Formats",
  },
  {
    id: "xml",
    name: "XML Tools",
    description:
      "Format and validate XML, compare two documents or convert data to JSON and YAML.",
    icon: "Code2",
    order: 15,
    slug: "xml",
    group: "Data Formats",
  },
  {
    id: "csv",
    name: "CSV & TSV Tools",
    description:
      "Inspect and filter rows, choose column types or export a table as JSON, Markdown or SQL.",
    icon: "Table",
    order: 16,
    slug: "csv",
    group: "Data Formats",
  },
  {
    id: "markdown",
    name: "Markdown Tools",
    description:
      "Preview Markdown, build a table of contents, extract links or convert between Markdown and HTML.",
    icon: "FileText",
    order: 17,
    slug: "markdown",
    group: "Data Formats",
  },
  {
    id: "math",
    name: "Numbers & Math",
    description:
      "Explore prime factors, check whole numbers and convert measurements between units.",
    icon: "Calculator",
    order: 18,
    slug: "math",
    group: "Utility",
  },
  {
    id: "image",
    name: "Image Tools",
    description:
      "Crop, resize and compress images, compare the result with the original or remove metadata.",
    icon: "Image",
    order: 19,
    slug: "image",
    group: "Visual & Media",
  },
  {
    id: "svg",
    name: "SVG Tools",
    description:
      "Preview and optimize SVG markup, inspect the result or export a PNG or JPEG.",
    icon: "Shapes",
    order: 20,
    slug: "svg",
    group: "Visual & Media",
  },
  {
    id: "web",
    name: "Web & SEO",
    description:
      "Preview social links, build metadata and structured data or generate a robots.txt file.",
    icon: "Globe2",
    order: 21,
    slug: "web",
    group: "Network & Web",
  },
  {
    id: "api",
    name: "API & OpenAPI",
    description:
      "Convert cURL commands to code, inspect OpenAPI definitions or build a sample API response.",
    icon: "Cloud",
    order: 22,
    slug: "api",
    group: "Developer Tools",
  },
  {
    id: "sql",
    name: "SQL & Database",
    description:
      "Format and validate SQL, compare schemas or turn JSON rows into INSERT statements.",
    icon: "Database",
    order: 23,
    slug: "sql",
    group: "Developer Tools",
  },
  {
    id: "network",
    name: "Network Tools",
    description:
      "Look up HTTP status codes, calculate subnet ranges and work with IP addresses.",
    icon: "Network",
    order: 24,
    slug: "network",
    group: "Network & Web",
  },
  {
    id: "validation",
    name: "Validation Tools",
    description:
      "Check whether email addresses, URLs, IP addresses and identifiers match the expected format.",
    icon: "CheckCircle",
    order: 25,
    slug: "validation",
    group: "Encoding & Security",
  },
  {
    id: "data",
    name: "Data Formats",
    description:
      "Inspect configuration files, read newline-delimited JSON or convert data between INI, JSON and TOML.",
    icon: "Database",
    order: 26,
    slug: "data",
    group: "Data Formats",
  },
  {
    id: "toml",
    name: "TOML Tools",
    description:
      "Format and validate a TOML configuration or convert it to JSON or YAML.",
    icon: "FileCode2",
    order: 27,
    slug: "toml",
    group: "Data Formats",
  },
  {
    id: "git",
    name: "Git & Version Control",
    description:
      "Review a diff, write a conventional commit message or test rules in a .gitignore file.",
    icon: "GitBranch",
    order: 28,
    slug: "git",
    group: "Developer Tools",
  },
  {
    id: "devops",
    name: "DevOps & Infrastructure",
    description:
      "Write and check Dockerfiles, Docker Compose configurations and Kubernetes manifests.",
    icon: "Container",
    order: 29,
    slug: "devops",
    group: "Developer Tools",
  },
  {
    id: "feeds",
    name: "Feeds & Structured Data",
    description:
      "Inspect and validate RSS or Atom feeds, read JSON Feed entries or work with structured data.",
    icon: "Rss",
    order: 30,
    slug: "feeds",
    group: "Network & Web",
  },
  {
    id: "communication",
    name: "Communication",
    description:
      "Read email headers, extract addresses and build email templates and signatures.",
    icon: "Mail",
    order: 31,
    slug: "communication",
    group: "Network & Web",
  },
  {
    id: "misc",
    name: "Miscellaneous",
    description:
      "Count and repeat characters, convert emoji or experiment with text effects.",
    icon: "Box",
    order: 32,
    slug: "misc",
    group: "Utility",
  },
  {
    id: "legal",
    name: "Legal & Compliance",
    description:
      "Draft a privacy policy, cookie policy or terms of service to review for your project.",
    icon: "Scale",
    order: 33,
    slug: "legal",
    group: "Utility",
  },
  {
    id: "reference",
    name: "Reference & Lookup",
    description:
      "Look up country, currency and language codes, find emoji or check keyboard shortcuts.",
    icon: "BookOpen",
    order: 34,
    slug: "reference",
    group: "Utility",
  },
] as const;

/**
 * Map of category IDs to Category objects for quick lookup.
 */
const categoryMap = new Map<string, Category>(
  CATEGORIES.map((cat) => [cat.id, cat])
);

/**
 * Get a category by its ID.
 *
 * @param id - Category ID
 * @returns Category if found, undefined otherwise
 */
export function getCategoryById(id: string): Category | undefined {
  return categoryMap.get(id);
}

/**
 * Get all categories sorted by order.
 *
 * @returns All categories
 */
export function getAllCategories(): readonly Category[] {
  return CATEGORIES;
}
