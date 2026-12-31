import { describe, expect, it } from "vitest";
import { getAllTools } from "@utils-live/tools";
import { workspaceMessages } from "@/i18n/workspace-messages";
import messages from "@/messages/en.json";

const file = ["base64File", "charsetFile"] as const;
const cases: [string, readonly string[]][] = [
  ["encoding/charset-detector", ["bomFile", "charsetFile"]],
  ["encoding/bom-remover", ["bomFile", "charsetFile"]],
  ["web/sri-hash-generator", ["charsetFile", "sriFile"]],
  ["encoding/base64-encode", file],
  ["encoding/base64-decode", file],
  ["encoding/base64url-encode", file],
  ["encoding/base64url-decode", file],
  ["regex/regex-tester", ["regexSuite", "regexWorkspace"]],
  ["api/curl-converter", ["curl"]],
  ["math/prime-factorization", ["primeWorkspace"]],
  ["css/gradient-generator", ["cssDemo"]],
  ["math/data-size-converter", ["units"]],
  ["diagram/qr-code-generator", ["artwork"]],
  ["svg/svg-wave-generator", ["artwork"]],
  ["feeds/rss-generator", ["feed"]],
  ["feeds/rss-validator", ["feed"]],
  ["datetime/holiday-lookup", ["calendar"]],
  ["text/url-extractor", ["extraction"]],
  ["markdown/image-extractor", ["extraction"]],
  ["text/date-extractor", ["calendar"]],
  ["math/gcd-lcm-calculator", ["commonFactors"]],
  ["math/prime-checker", ["primeWorkspace"]],
  ["data/ndjson-parser", ["ndjson"]],
  ["data/json-to-ndjson", ["ndjson"]],
  ["json/formatter", []],
  ["json/size-analyzer", ["jsonSize"]],
];

describe("workspace messages", () => {
  it.each(cases)("sends the relevant extra labels to %s", (id, labels) => {
    expect(Object.keys(workspaceMessages(messages, id)).sort()).toEqual(labels);
  });
  it("keeps shared UI available and accounts for every group in the catalog", () => {
    const common = workspaceMessages(messages);
    expect(common.shell).toBe(messages.tools.shell);
    const all = { ...common };
    for (const { meta } of getAllTools()) {
      for (const [key, group] of Object.entries(
        workspaceMessages(messages, meta.id)
      )) {
        expect(common).not.toHaveProperty(key);
        all[key] = group;
      }
    }
    expect(all).toEqual(messages.tools);
  });
});
