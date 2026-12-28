import { describe, it, expect } from "vitest";
import { getTool } from "@/lib/tools/get-tool";
import {
  getFileExtension,
  getToolDownload,
} from "@/app/[locale]/tools/[category]/[tool]/layouts/utils";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { exampleResult } from "@/lib/tools/workspace-formats";

describe("workspace source and result formats", () => {
  it.each([
    ["csv/formatter", "csv", "csv", ".csv"],
    ["csv/to-tsv", "csv", "tsv", ".tsv"],
    ["csv/to-json", "csv", "json", ".json"],
    ["markdown/to-html", "markdown", "html", ".html"],
    ["markdown/from-html", "html", "markdown", ".md"],
    ["data/json-to-toml", "json", "toml", ".toml"],
    ["data/ndjson-parser", "ndjson", "json", ".json"],
    ["data/json-to-ndjson", "json", "ndjson", ".ndjson"],
    ["toml/validator", "toml", "json", ".json"],
    ["code/graphql-formatter", "graphql", "graphql", ".graphql"],
    ["json/json-to-csharp", "json", "csharp", ".cs"],
    ["json/json-to-java", "json", "java", ".java"],
    ["diagram/mermaid-editor", "mermaid", "mermaid", ".mmd"],
    ["diagram/wifi-qr-code", "plaintext", "xml", ".svg"],
    ["svg/svg-optimizer", "xml", "xml", ".svg"],
    ["network/curl-builder", "plaintext", "shell", ".sh"],
  ])(
    "keeps %s input, result and file type consistent",
    (id, source, result, extension) => {
      const [category, slug] = id.split("/");
      const { ui, meta } = getTool(category!, slug!)!;
      expect(ui.inputLanguage).toBe(source);
      expect(ui.outputLanguage).toBe(result);
      expect(getToolDownload(meta.name, ui).filename.endsWith(extension)).toBe(
        true
      );
    }
  );
  it("exports the actual artifact without stripping similarly named user keys", () => {
    const html = "<p>hello</p>";
    expect(presentStandardResult({ html }, "markdown/to-html").output).toBe(
      html
    );
    expect(
      presentStandardResult({ formatted: "# Title" }, "markdown/formatter")
        .output
    ).toBe("# Title");
    expect(
      presentStandardResult(
        { toc: "- link", headings: [] },
        "markdown/toc-generator"
      ).output
    ).toBe("- link");
    expect(
      presentStandardResult(
        { command: "curl example.test" },
        "network/curl-builder"
      ).output
    ).toBe("curl example.test");
    const user = '{"html":"a","output":"b"}';
    expect(exampleResult("json/formatter", user)).toBe(user);
    expect(
      exampleResult(
        "csv/to-json",
        JSON.stringify({ output: user, rowCount: 1 })
      )
    ).toBe(user);
    expect(exampleResult("csv/stats", '{"count":2}')).toBe('{"count":2}');
    expect(getFileExtension("unknown")).toBe(".txt");
  });
  it("does not grant script permissions to converted Markdown or generated images", () => {
    for (const [category, slug] of [
      ["markdown", "to-html"],
      ["diagram", "wifi-qr-code"],
      ["svg", "svg-avatar-generator"],
    ]) {
      const { ui } = getTool(category!, slug!)!;
      expect(ui.outputRenderer).toBe("html");
      expect(ui.htmlPreviewAllowScripts).not.toBe(true);
    }
  });
});
