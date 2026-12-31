import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to extract IP addresses from"),
});

const outputSchema = z.object({
  ips: z.array(z.string()).describe("All extracted IP addresses"),
  ipv4: z.array(z.string()).describe("IPv4 addresses"),
  ipv6: z.array(z.string()).describe("IPv6 addresses"),
  count: z.number().describe("Total count"),
  unique: z.array(z.string()).describe("Unique IPs"),
});

const optionsSchema = z.object({
  unique: z.boolean().default(true).describe("Return only unique IPs"),
  includeIPv6: z.boolean().default(true).describe("Include IPv6 addresses"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

// Capture the entire candidate before validation so malformed or compressed
// addresses cannot match a shorter valid prefix. Leave IPv4 ports behind.
const candidates =
  /(?<![\w.])(?<![a-f\d:]:)(?:[a-f\d]{0,4}:[a-f\d:.]+|(?:\d{1,3}\.){3}\d{1,3})(?!\w|\.\w)/gi;

function validIPv6(address: string): boolean {
  if (!address.includes(":") || address.length > 45) return false;
  if (!address.includes(".")) return z.regexes.ipv6.test(address);

  // The dotted tail of an IPv4-mapped address occupies two hex groups.
  const tail = address.lastIndexOf(":") + 1;
  return (
    z.regexes.ipv4.test(address.slice(tail)) &&
    z.regexes.ipv6.test(address.slice(0, tail) + "0:0")
  );
}

/**
 * Extracts IP addresses from text.
 */
function execute(input: Input, options?: Options): Output {
  const uniqueOnly = options?.unique ?? true;
  const includeIPv6 = options?.includeIPv6 ?? true;

  const v4 = new Set<string>(),
    v6 = new Set<string>();
  let ips: string[] = [];
  for (const match of input.input.matchAll(candidates)) {
    const ip = match[0].replace(/\.$/, "");
    if (z.regexes.ipv4.test(ip)) v4.add(ip);
    else if (includeIPv6 && validIPv6(ip)) v6.add(ip.toLowerCase());
    else continue;
    ips.push(ip);
  }
  const ipv4 = [...v4];
  const ipv6 = [...v6];
  const unique = [...new Set(ips.map((ip) => ip.toLowerCase()))];

  if (uniqueOnly) {
    ips = unique;
  }

  return {
    ips,
    ipv4,
    ipv6,
    count: ips.length,
    unique,
  };
}

/**
 * IP Address Extractor tool.
 * Extracts IP addresses from text.
 */
export const ipExtractor = defineTool({
  meta: {
    id: "text/ip-extractor",
    name: "IP Address Extractor",
    description:
      "Free online IP address extractor — find and extract IPv4 and IPv6 addresses from text instantly in your browser. No data is stored. Returns unique IPs, counts, and separates IPv4 from IPv6.",
    category: "text",
    subgroup: "Extraction",
    tier: ToolTier.CLIENT,
    keywords: ["ip", "extract", "address", "ipv4", "ipv6", "network"],
    examples: [
      {
        title: "Extract IPs from logs",
        description: "Find IP addresses in server log entries",
        input:
          "Connection from 192.168.1.1 refused. Retry from 10.0.0.5 succeeded.",
        output:
          '{\n  "ips": [\n    "192.168.1.1",\n    "10.0.0.5"\n  ],\n  "ipv4": [\n    "192.168.1.1",\n    "10.0.0.5"\n  ],\n  "ipv6": [],\n  "count": 2,\n  "unique": [\n    "192.168.1.1",\n    "10.0.0.5"\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
