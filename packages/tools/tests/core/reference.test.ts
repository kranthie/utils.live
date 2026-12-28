import { describe, expect, it } from "vitest";
import { executeTool } from "../../src/core/executor";
import { unicodeSequence } from "../../src/core/reference";
import {
  countryCodeReference,
  currencyCodeReference,
  emojiReference,
  keyboardShortcutsReference,
  languageCodeReference,
} from "../../src/tools/reference";
import { htmlEntityReference } from "../../src/tools/misc/html-entity-reference";
import { mimeTypeReference } from "../../src/tools/misc/mime-type-reference";
import { httpHeadersReference } from "../../src/tools/network/http-headers-reference";

type Report = {
  entries: Record<string, string>[];
  total: number;
  output: string;
};

describe("interactive reference reports", () => {
  it.each([
    [
      countryCodeReference,
      { filter: "  IN " },
      { name: "India", alpha2: "IN", alpha3: "IND", dialCode: "+91" },
    ],
    [
      languageCodeReference,
      { filter: "it" },
      { name: "Italian", alpha2: "it", alpha3: "ita" },
    ],
    [currencyCodeReference, { filter: "€" }, { code: "EUR", symbol: "€" }],
    [
      emojiReference,
      { filter: "❤" },
      { emoji: "❤️", unicode: "U+2764 U+FE0F" },
    ],
    [
      emojiReference,
      { filter: "u+1f680" },
      { emoji: "🚀", unicode: "U+1F680" },
    ],
    [
      keyboardShortcutsReference,
      { app: "vscode", filter: "Ctrl+Shift+F" },
      { windowsLinux: "Ctrl+Shift+F", macOS: "Cmd+Shift+F" },
    ],
    [
      keyboardShortcutsReference,
      { app: "vscode", filter: "Go to line" },
      { action: "Go to line", macOS: "Ctrl+G" },
    ],
    [
      keyboardShortcutsReference,
      { app: "chrome", filter: "Next tab" },
      { action: "Next tab", macOS: "Cmd+Option+Right" },
    ],
    [
      keyboardShortcutsReference,
      { app: "git", filter: "git status" },
      { command: "git status" },
    ],
    [
      mimeTypeReference,
      { category: "message" },
      { extension: ".eml", mimeType: "message/rfc822" },
    ],
    [
      htmlEntityReference,
      { filter: "★" },
      { character: "★", entity: "&starf;", decimal: "&#9733;" },
    ],
    [
      htmlEntityReference,
      { filter: "\u00a0" },
      { character: "\u00a0", entity: "&nbsp;", decimal: "&#160;" },
    ],
    [
      httpHeadersReference,
      { search: "Content-Type" },
      { header: "Content-Type" },
    ],
  ] as const)(
    "puts exact matches first for $0.meta.id",
    async (tool, input, first) => {
      const result = await executeTool<Report>(tool, input);
      expect(result.success).toBe(true);
      if (!result.success) return;
      expect(result.data.entries[0]).toMatchObject(first);
      expect(result.data.total).toBeGreaterThanOrEqual(
        result.data.entries.length
      );
      expect(result.data.output).toContain(Object.values(first)[0]);
    }
  );

  it("returns no rows for a missing match within a category", async () => {
    const result = await executeTool<Report>(emojiReference, {
      category: "animals",
      filter: "rocket",
    });
    expect(result).toMatchObject({
      success: true,
      data: { entries: [], total: 9 },
    });
  });

  it("keeps joiners and variation selectors in the copyable sequence", () => {
    expect(unicodeSequence("👩‍💻")).toBe("U+1F469 U+200D U+1F4BB");
    expect(unicodeSequence("✈️")).toBe("U+2708 U+FE0F");
  });
});
