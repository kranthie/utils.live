import { toolIntro } from "./tool-intro";

// A full tool description can describe several workflows. Give dense cards
// one complete task, keeping details on the destination page.
const shortEnglish: Record<string, string> = {
  "json/diff":
    "Compare exact values, copy JSON Pointers and export a JSON Patch.",
  "json/tree-viewer":
    "Search nested arrays and objects and copy values or JSON Pointers.",
  "json/json-schema-validator-api":
    "Check a schema for common mistakes in types, formats and required properties.",
  "json/json-schema-validator-tool":
    "Check JSON values against schema rules for types, patterns, limits and required fields.",
  "encoding/bom-remover":
    "Remove a file’s leading byte-order mark and preserve the remaining bytes.",
  "encoding/charset-detector":
    "Inspect a file’s signature, compare encodings and save a UTF-8 copy.",
  "markdown/formatter":
    "Normalize Markdown headings, spacing and trailing whitespace.",
  "markdown/link-extractor":
    "List inline links, reference links and autolinks in Markdown.",
  "markdown/image-extractor":
    "Find image references and HTML image tags in Markdown.",
  "markdown/to-plain-text":
    "Strip Markdown formatting from headings, links, code and tables.",
  "markdown/from-slack":
    "Convert Slack messages, links and mentions to Markdown.",
  "markdown/to-jira":
    "Convert Markdown lists, links and code blocks to Jira wiki markup.",
  "markdown/to-discord":
    "Prepare Markdown for Discord, including image links and timestamps.",
  "markdown/to-bbcode":
    "Turn Markdown headings, lists and code blocks into BBCode for forums.",
  "markdown/linter":
    "Find extra whitespace, malformed headings and bare URLs in Markdown.",
  "markdown/link-checker":
    "Flag empty URLs, unencoded spaces and unresolved variables in Markdown links.",
  "markdown/to-confluence":
    "Turn Markdown tables, links and lists into Confluence wiki markup.",
  "markdown/textile-to-md":
    "Convert Textile headings, lists and tables to Markdown.",
  "api/openapi-viewer":
    "Browse endpoints, servers and schemas in an OpenAPI or Swagger document.",
  "api/openapi-validator":
    "Check OpenAPI operation and response structure and flag unresolved local references.",
  "api/openapi-diff":
    "Compare API versions for changed paths, schemas and properties.",
  "api/request-builder":
    "Build a request with headers and a body for fetch, cURL, HTTPie or wget.",
  "api/webhook-curl-generator":
    "Prepare a cURL command with a webhook payload and headers.",
  "code/md-formatter":
    "Tidy Markdown whitespace and separate headings and lists.",
  "code/syntax-highlighter":
    "Create syntax-highlighted HTML in light or dark colors.",
  "code/eslint-config-generator":
    "Build a flat or legacy ESLint config with framework presets.",
  "code/tsconfig-generator":
    "Set up TypeScript compiler options, path aliases and source maps.",
  "code/babel-config-generator":
    "Choose Babel presets for browser, Node.js and universal projects.",
  "code/env-generator":
    "Create an environment variable template for your framework.",
  "code/env-validator":
    "Find duplicate keys, missing values and unmatched quotes in a dotenv file.",
  "code/sql-to-typescript":
    "Generate TypeScript interfaces from SQL tables and preserve nullable types.",
  "color/color-picker":
    "Pick a color, convert between HEX, RGB and HSL and check brightness.",
  "color/palette-generator": "Build a coordinated palette from one base color.",
  "datetime/unix-timestamp":
    "Convert Unix timestamps to UTC and back with up to nanosecond precision.",
  "diagram/pdf417-info":
    "Check PDF417 barcode capacity, encoding options and error correction.",
  "image/exif-reader":
    "Read JPEG dimensions, camera, orientation, date and exposure details.",
  "image/image-splitter":
    "Split an image into PNG tiles and save individual files or a ZIP.",
  "math/length-converter":
    "Convert distances from nanometers to miles and nautical miles.",
  "math/prime-factorization":
    "Explore a factor tree, prime powers and step-by-step division.",
  "network/subnet-calculator":
    "Find the network, broadcast address and host range for an IPv4 subnet.",
  "network/ip-range-calculator":
    "Count addresses and find the smallest set of CIDR blocks for a range.",
  "network/mac-address-lookup":
    "Inspect a MAC address, its vendor prefix, flags and alternate formats.",
  "network/integer-to-ip":
    "Convert a decimal, hex or octal number to dotted IPv4.",
  "network/ip-info-parser":
    "Inspect IPv4 and IPv6 addresses and find their reverse DNS names.",
  "network/ip-to-integer":
    "Convert IPv4 to an integer and inspect each octet in binary or hex.",
  "network/ipv6-expander":
    "Expand a compressed IPv6 address into eight groups and binary digits.",
  "network/har-analyzer":
    "Find slow requests, status codes and domain totals in a HAR file.",
  "network/http-headers-reference":
    "Look up HTTP headers by category and see usage examples.",
  "regex/regex-tester":
    "Inspect JavaScript matches and capture groups and run saved test cases.",
  "regex/password-regex":
    "Build a pattern with length and character rules for passwords.",
  "sql/to-json":
    "Inspect SQL tables, columns and expressions in a JSON syntax tree.",
  "sql/sql-query-builder":
    "Build read and write queries for MySQL, PostgreSQL or SQLite.",
  "sql/redis-command-builder":
    "Generate Redis commands for the CLI, Node.js or Python.",
  "sql/mongodb-query-builder":
    "Build MongoDB queries for the shell, Node.js or Python.",
  "sql/database-url-converter":
    "Turn a database URL into environment variables or framework settings.",
  "sql/diff": "Compare SQL columns, tables, joins and clauses side by side.",
  "sql/schema-diff":
    "Compare schemas and review ALTER TABLE statements for changed columns.",
  "sql/select-builder":
    "Build a SELECT query with joins, filters, grouping and sorting.",
  "svg/svg-pattern-generator":
    "Design a repeating SVG pattern with dots, grids, chevrons or hexagons.",
  "svg/svg-background-generator":
    "Create a gradient background with waves, shapes or noise.",
  "web/social-preview":
    "Preview link cards and check Open Graph and Twitter tags.",
  "diagram/upc-e-generator":
    "Create UPC-E barcodes as SVG from 6-digit compressed codes.",
};

export function toolSummary(
  id: string,
  description: string,
  locale: string
): string {
  if (locale === "en" && Object.hasOwn(shortEnglish, id))
    return shortEnglish[id]!;
  const intro = toolIntro(description);
  return locale === "en" ? intro.split(/(?<=\.) (?=[A-Z])/, 1)[0]! : intro;
}
