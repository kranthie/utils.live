// @vitest-environment node
import { describe, expect, it } from "vitest";
import { executeTool, getAllTools } from "@utils-live/tools";
import { getTool } from "@/lib/tools/get-tool";
import { detailModes } from "@/lib/tools/comparison";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { resultFormat } from "@/lib/tools/result-format";
import { getToolDownload } from "@/app/[locale]/tools/[category]/[tool]/layouts/utils";

describe("result syntax and downloads", () => {
  it.each([
    ["code/env-generator", { keysOnly: true }, "ini", ".env.example"],
    ["code/env-generator", { keysOnly: false }, "ini", ".env"],
    ["code/eslint-config-generator", { format: "legacy" }, "json", ".json"],
    ["code/eslint-config-generator", { format: "flat" }, "javascript", ".js"],
    ["code/prettier-config-generator", { format: "yaml" }, "yaml", ".yaml"],
    ["code/babel-config-generator", { format: "js" }, "javascript", ".js"],
    ["sql/elasticsearch-query-builder", { format: "curl" }, "shell", ".sh"],
    ["sql/mongodb-query-builder", { format: "python" }, "python", ".py"],
    [
      "sql/redis-command-builder",
      { format: "node-redis" },
      "javascript",
      ".js",
    ],
    [
      "sql/database-url-converter",
      { targetFormat: "typeorm" },
      "json",
      ".json",
    ],
    [
      "sql/database-url-converter",
      { targetFormat: "knex" },
      "javascript",
      ".js",
    ],
    [
      "sql/database-url-converter",
      { targetFormat: "prisma" },
      "plaintext",
      ".prisma",
    ],
    [
      "sql/database-url-converter",
      { targetFormat: "spring" },
      "ini",
      ".properties",
    ],
    ["sql/database-url-converter", { targetFormat: "laravel" }, "ini", ".env"],
    [
      "communication/teams-formatter",
      { format: "adaptive-card" },
      "json",
      ".json",
    ],
    [
      "communication/telegram-formatter",
      { mode: "markdown" },
      "markdown",
      ".md",
    ],
    ["api/curl-converter", { target: "php-curl" }, "php", ".php"],
  ] as const)(
    "uses the selected format for %s %j",
    (id, fields, language, suffix) => {
      const [category, slug] = id.split("/");
      const { ui, meta } = getTool(category!, slug!)!;
      const result = resultFormat(id, fields)!;
      expect(result.language).toBe(language);
      expect(
        getToolDownload(
          meta.name,
          { ...ui, downloadFormat: result.extension ?? ui.downloadFormat },
          result.language
        ).filename.endsWith(suffix)
      ).toBe(true);
    }
  );

  it("matches automatic comment removal to the detected language", () => {
    expect(
      resultFormat(
        "code/comment-stripper",
        { language: "auto" },
        "#main {}",
        "css"
      )
    ).toEqual({ language: "css" });
  });

  it("uses the detected format and distinguishes a SAML diagnostic from XML", () => {
    expect(
      resultFormat("code/batch-minify", { format: "auto" }, "{}", "json")
        ?.language
    ).toBe("json");
    expect(
      resultFormat("jwt/saml-decoder", {}, "Unsupported data")?.language
    ).toBe("plaintext");
    expect(resultFormat("jwt/saml-decoder", {}, "<sample />")).toBeUndefined();
  });

  it("unwraps only published response envelopes", () => {
    expect(
      getTool("network", "cidr-to-range")!.examples[0]!.output
    ).not.toContain('"output":');
    expect(getTool("css", "formatter")!.examples[0]!.output).toContain("{");
    expect(getTool("xml", "minify")!.examples[0]!.output).toMatch(/^</);
  });

  it("can parse every advertised JSON download with the published input and options", async () => {
    let total = 0;
    for (const tool of getAllTools()) {
      const [category, slug] = tool.meta.id.split("/");
      const { ui, meta, examples } = getTool(category!, slug!)!;
      for (const example of examples) {
        const input =
          typeof example.input === "string"
            ? { input: example.input }
            : example.input;
        const fields = { ...input, ...example.options };
        const format = resultFormat(meta.id, fields);
        const { filename } = getToolDownload(
          meta.name,
          { ...ui, downloadFormat: format?.extension ?? ui.downloadFormat },
          format?.language
        );
        if (!filename.endsWith(".json")) continue;
        const run = await executeTool<Record<string, unknown>>(
          tool,
          input,
          example.options
        );
        if (!run.success) throw new Error(meta.id + ": " + run.error.message);
        const text =
          meta.id === "code/package-json-merger"
            ? String(run.data.original)
            : detailModes(meta.id)
              ? JSON.stringify(run.data)
              : presentStandardResult(run.data, meta.id).output;
        expect(
          () => {
            JSON.parse(text);
          },
          meta.id + " " + example.title
        ).not.toThrow();
        total++;
      }
    }
    expect(total).toBeGreaterThan(100);
  }, 30_000);
});
