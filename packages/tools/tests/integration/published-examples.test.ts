import { describe, expect, it } from "vitest";
import { getAllTools, executeTool } from "../../src";

// For these tools the published output is the actual report, including the
// exact values developers copy. Generators with randomized outputs are excluded.
const exactReports = new Set([
  "json/diff",
  "reference/country-code-reference",
  "reference/currency-code-reference",
  "reference/language-code-reference",
  "reference/emoji-reference",
  "reference/keyboard-shortcuts-reference",
  "network/http-headers-reference",
  "misc/mime-type-reference",
  "misc/html-entity-reference",
  "api/curl-converter",
  "crypto/aes-decrypt",
  "crypto/chacha20-decrypt",
  "crypto/rsa-decrypt",
  "crypto/pem-parser",
  "crypto/key-fingerprint",
  "crypto/csr-decoder",
  "crypto/certificate-decoder",
]);

// Exercise every published example with its own options. Many generators
// produce random, clock-dependent or platform-specific values, so this sweep
// checks the declared output contract. Tool-specific tests cover exact values.
describe("published tool examples", () => {
  const tools = getAllTools();
  it("covers the whole catalog", () => {
    expect(tools.length).toBeGreaterThanOrEqual(724);
    expect(
      tools
        .filter(({ meta }) => !meta.examples?.length)
        .map(({ meta }) => meta.id)
    ).toEqual([]);
  });
  for (const tool of tools) {
    for (const example of tool.meta.examples ?? []) {
      it(
        tool.meta.id + " · " + example.title,
        async () => {
          const input =
            typeof example.input === "string"
              ? { input: example.input }
              : example.input;
          const result = await executeTool(tool, input, example.options);
          if (!result.success) throw new Error(result.error.message);
          const parsed = tool.outputSchema.parse(result.data) as Record<
            string,
            unknown
          >;
          expect(Object.keys(parsed).length).toBeGreaterThan(0);
          if (exactReports.has(tool.meta.id)) {
            expect(parsed.output).toBe(example.output);
          } else if (tool.meta.id === "csv/to-json") {
            expect(parsed).toMatchObject(
              JSON.parse(example.output) as Record<string, unknown>
            );
          }
        },
        15000
      );
    }
  }
});
