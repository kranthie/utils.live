import { describe, expect, it, vi } from "vitest";
import { generateMetadata } from "@/app/[locale]/tools/[category]/[tool]/page";
import { getToolSeoDescription } from "@/lib/seo/description-helper";
import { getAllToolCards } from "@/lib/tools/get-tool";
import en from "@/messages/en.json";

vi.mock("next-intl/server", () => ({
  setRequestLocale: vi.fn(),
  getMessages: () => en,
}));
vi.mock("@/i18n/navigation", () => ({ Link: () => null }));
vi.mock("@/app/[locale]/tools/[category]/[tool]/tool-page-client", () => ({
  ToolPageClient: () => null,
}));

describe("tool search descriptions", () => {
  it("keeps the task and specific details", () => {
    expect(getToolSeoDescription(en.toolMeta.json.validator.description)).toBe(
      "Check JSON syntax and get detailed error information. Reports error line/column position and detected JSON type."
    );
  });

  it("keeps complete sentences including decimal values and file names", () => {
    const summary =
      "Read an OpenAPI 3.1 contract from api.yaml. Check the document structure.";
    const description =
      summary +
      " Compare each operation with its parameters, responses, request bodies and local schema references.";
    expect(getToolSeoDescription(description)).toBe(summary);
  });

  it("keeps a long first sentence whole", () => {
    const description = "Read " + "example ".repeat(20) + "files.";
    expect(getToolSeoDescription(description)).toBe(description);
  });

  it("publishes unique, complete descriptions across the English catalog", async () => {
    const tools = getAllToolCards();
    const descriptions = new Set<string>();
    for (const { id, category } of tools) {
      const tool = id.split("/")[1]!;
      const metadata = await generateMetadata({
        params: Promise.resolve({ locale: "en", category, tool }),
      });
      const description = metadata.description ?? "";
      expect(description, id).toMatch(/\S[.!?]$/);
      expect(description.length, id).toBeLessThanOrEqual(160);
      expect(metadata.openGraph?.description, id).toBe(description);
      expect(metadata.twitter?.description, id).toBe(description);
      if (id === "math/prime-checker") {
        expect(description).toBe(
          en.toolMeta.math["prime-checker"].seoDescription
        );
      }
      descriptions.add(description);
    }
    expect(descriptions.size).toBe(tools.length);
  });
});
