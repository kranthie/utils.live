import type { AbstractIntlMessages } from "next-intl";
import { extractionTools } from "@/lib/tools/extracted-values";
import { artworkTools } from "@/lib/tools/artwork";
import { feedPreviews } from "@/lib/tools/feed";
import { designs } from "@/lib/tools/css-example";
import { unitGroups } from "@/lib/tools/units";

// Keys outside this list stay in the shared dictionary. Only split a group
// when every use of it lives under the relevant ToolPageClient.
const base64 = [
  "encoding/base64-encode",
  "encoding/base64-decode",
  "encoding/base64url-encode",
  "encoding/base64url-decode",
];
const routesByGroup: Record<string, readonly string[]> = {
  artwork: artworkTools,
  extraction: extractionTools,
  commonFactors: ["math/gcd-lcm-calculator"],
  ndjson: ["data/ndjson-parser", "data/json-to-ndjson"],
  jsonSize: ["json/size-analyzer"],
  calendar: ["datetime/holiday-lookup", "text/date-extractor"],
  feed: [...feedPreviews, "feeds/rss-validator"],
  cssDemo: Object.keys(designs),
  units: Object.keys(unitGroups),
  regexWorkspace: ["regex/regex-tester"],
  regexSuite: ["regex/regex-tester"],
  bomFile: ["encoding/bom-remover", "encoding/charset-detector"],
  charsetFile: [
    "encoding/bom-remover",
    "encoding/charset-detector",
    "web/sri-hash-generator",
    ...base64,
  ],
  base64File: base64,
  sriFile: ["web/sri-hash-generator"],
  curl: ["api/curl-converter"],
  primeWorkspace: ["math/prime-factorization", "math/prime-checker"],
};

/** Omit the tool ID in the locale layout to get shared UI strings. */
export function workspaceMessages(
  messages: AbstractIntlMessages,
  toolId?: string
): AbstractIntlMessages {
  const tools = messages.tools as AbstractIntlMessages;
  return Object.fromEntries(
    Object.entries(tools).filter(([key]) => {
      const routes = routesByGroup[key];
      return toolId ? routes?.includes(toolId) : !routes;
    })
  );
}
