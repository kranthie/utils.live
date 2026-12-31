import { describe, expect, it } from "vitest";
import { marked, type Tokens } from "marked";
import { executeTool } from "../../../src/core/executor";
import { markdownEscaper } from "../../../src/tools/markdown/escaper";
import { jiraToMarkdown } from "../../../src/tools/markdown/from-jira";
import { frontmatterEditor } from "../../../src/tools/markdown/frontmatter-editor";
import { markdownImageExtractor } from "../../../src/tools/markdown/image-extractor";
import { markdownLinkExtractor } from "../../../src/tools/markdown/link-extractor";
import { markdownLinter } from "../../../src/tools/markdown/linter";
import { markdownTocGenerator } from "../../../src/tools/markdown/toc-generator";
import { markdownLinkChecker } from "../../../src/tools/markdown/link-checker";
import { markdownTableFormatter } from "../../../src/tools/markdown/table-formatter";
import { markdownToConfluence } from "../../../src/tools/markdown/to-confluence";
import { markdownToJira } from "../../../src/tools/markdown/to-jira";
import { markdownToPlainText } from "../../../src/tools/markdown/to-plain-text";
import { markdownToSlack } from "../../../src/tools/markdown/to-slack";

describe("Markdown publication fidelity", () => {
  it("renders literal character references and automatic links as text after escaping", async () => {
    const input = "&copy; https://example.org/Guide and info@example.org";
    const result = await executeTool<{ output: string }>(markdownEscaper, {
      input,
    });
    if (!result.success) throw new Error(result.error.message);
    expect(marked.parse(result.data.output)).toBe(
      "<p>&amp;copy; https://example.org/Guide and info@example.org</p>\n"
    );
  });

  it("keeps code, identifiers and comparisons in prose without leaking pieces of a URL", async () => {
    const input =
      'A < B > C foo_bar_baz `x_y_z` [Go](docs/quick_(start).md "Quick")\n\n- [x] Done\n- [ ] Next';
    expect(await executeTool(markdownToPlainText, { input })).toMatchObject({
      success: true,
      data: { output: "A < B > C foo_bar_baz x_y_z Go\n\nDone\nNext" },
    });
  });

  it("uses complete inline and reference destinations while preserving malformed link diagnostics", async () => {
    const input = [
      '[doc](path(a(b)).md "Intro (v2)")',
      "[bad](https://example.org/no space)",
      "\\[link](no.md) [example][web]",
      "",
      "[web]: https://example.org",
      "(https://example.org/test_(article)).",
      "`` `[skip](link)` `` and [![logo](img.png)](test.md)",
    ].join("\r\n");
    expect(await executeTool(markdownLinkChecker, { input })).toMatchObject({
      success: true,
      data: {
        totalLinks: 6,
        links: [
          { line: 1, url: "path(a(b)).md" },
          { line: 2, url: "https://example.org/no space", valid: false },
          { line: 3, url: "https://example.org" },
          { line: 6, url: "https://example.org/test_(article)" },
          { line: 7, url: "test.md" },
          { line: 7, url: "img.png" },
        ],
      },
    });
  });

  it("preserves indented code and line endings and stops before a heading or list with a pipe", async () => {
    const prefix = "    a | b\r\n    ---|---\r\n    c | d\n\n";
    const suffix = "\r\n# About | setup\n- one | two\r\n";
    const input = prefix + "|A|B|\n|--|--|\n|first|second|" + suffix;
    const formatted = await executeTool<{
      output: string;
      tablesFormatted: number;
    }>(markdownTableFormatter, { input });
    if (!formatted.success) throw new Error(formatted.error.message);
    expect(formatted.data.tablesFormatted).toBe(1);
    expect(formatted.data.output.startsWith(prefix)).toBe(true);
    expect(formatted.data.output.endsWith(suffix)).toBe(true);
    expect(
      await executeTool(markdownTableFormatter, {
        input: formatted.data.output,
      })
    ).toMatchObject({ success: true, data: formatted.data });
  });

  it("keeps a final backslash separate from the next cell even with zero padding", async () => {
    const input = "|A|B|\n|--|--|\n| end\\ |2|";
    const result = await executeTool<{ output: string }>(
      markdownTableFormatter,
      { input },
      { padding: 0 }
    );
    if (!result.success) throw new Error(result.error.message);
    const table = marked.lexer(result.data.output)[0] as Tokens.Table;
    expect(table.rows[0]!.map((cell) => cell.text)).toEqual(["end\\", "2"]);
    expect(
      await executeTool(
        markdownTableFormatter,
        { input: result.data.output },
        { padding: 0 }
      )
    ).toMatchObject({ success: true, data: result.data });
    expect(await executeTool(markdownToConfluence, { input })).toMatchObject({
      success: true,
      data: { output: "||A||B||\n|end\\ |2|" },
    });
  });

  it("keeps escaped pipes and link markup in Confluence cells and recognizes tasks after a table", async () => {
    const input =
      "|A|B|\n|--|--|\n|a\\|b|[link](https://example.org)|\n# About | setup\n- [x] Done\n- [ ] Next";
    expect(await executeTool(markdownToConfluence, { input })).toMatchObject({
      success: true,
      data: {
        output:
          "||A||B||\n|a\\|b|[link|https://example.org]|\nh1. About | setup\n(/) Done\n(x) Next",
      },
    });
  });

  it.each([markdownToConfluence, markdownToJira, markdownToSlack])(
    "protects URL case, underscores, parentheses and code in $meta.name",
    async (tool) => {
      const url = "https://example.org/A__b__c_(Mix)?x=Hi&y=1";
      const input = "# Visit [Docs](" + url + ' "Title") and `Go`';
      const output =
        tool === markdownToSlack
          ? "*VISIT <" + url + "|DOCS> AND `Go`*"
          : "h1. Visit [Docs|" + url + "] and {{Go}}";
      expect(await executeTool(tool, { input })).toMatchObject({
        success: true,
        data: { output },
      });
    }
  );

  it("retains nested Markdown, template expressions and existing line endings in Jira code", async () => {
    const body = "```\r\n{{name}} and *literal* $&\r\n```\r\n";
    expect(
      await executeTool(jiraToMarkdown, {
        input: "{code:md}\r\n" + body + "{code}",
      })
    ).toMatchObject({
      success: true,
      data: { output: "````md\r\n" + body + "````" },
    });
  });

  it("closes a one-line Jira block and converts a URL label once", async () => {
    const input =
      "{code}foo *bar*{code}\n\n[https://example.org|https://example.org] and *bold*";
    expect(await executeTool(jiraToMarkdown, { input })).toMatchObject({
      success: true,
      data: {
        output:
          "```\nfoo *bar*\n```\n\n[https://example.org](https://example.org) and **bold**",
      },
    });
  });

  it("preserves unrelated YAML values and reports large nested integers as exact strings", async () => {
    const input =
      "---\nid: 0012\nprice: 1.00e3\nnested:\n  - 9007199254740993\n  - 12\n---\nBody";
    expect(
      await executeTool(
        frontmatterEditor,
        { input },
        { updates: { draft: true } }
      )
    ).toMatchObject({
      success: true,
      data: {
        output: input.replace("---\nBody", "draft: true\n---\nBody"),
        frontmatter: {
          id: 12,
          price: 1000,
          nested: ["9007199254740993", 12],
          draft: true,
        },
      },
    });
    expect(
      await executeTool(frontmatterEditor, { input }, { updates: { id: 12 } })
    ).toMatchObject({ success: true, data: { output: input } });
    expect(
      await executeTool(frontmatterEditor, { input }, { updates: { id: 15 } })
    ).toMatchObject({
      success: true,
      data: { output: input.replace("0012", "15") },
    });
  });

  it("keeps YAML links and comments out of reports without shifting diagnostic line numbers", async () => {
    const input =
      "---\ncreated: 2026-01-15\n# Internal\n#Imported\nfoo: https://example.invalid/internal\n---\n# Read [this](https://example.org/help_(page))\n## a_b_c\n#Bad\nA [missing]()\n";
    expect(await executeTool(markdownTocGenerator, { input })).toMatchObject({
      success: true,
      data: { toc: "- [Read this](#read-this)\n  - [a_b_c](#a_b_c)" },
    });
    expect(await executeTool(markdownLinter, { input })).toMatchObject({
      success: true,
      data: { issues: [{ line: 9, rule: "no-missing-space-header" }] },
    });
    expect(await executeTool(markdownLinkChecker, { input })).toMatchObject({
      success: true,
      data: {
        totalLinks: 2,
        links: [
          { line: 7, valid: true },
          { line: 10, valid: false },
        ],
      },
    });
    expect(await executeTool(markdownLinkExtractor, { input })).toMatchObject({
      success: true,
      data: { uniqueUrls: ["https://example.org/help_(page)", ""] },
    });
  });

  it("leaves comments and raw HTML text out of the image list", async () => {
    const input = [
      '<!-- <img src="old.png"> -->',
      "<script>const sample = '<img src=\"example.jpg\">';</script>",
      '<img src="live.png">',
    ].join("\n");
    expect(await executeTool(markdownImageExtractor, { input })).toMatchObject({
      success: true,
      data: { count: 1, uniqueSrcs: ["live.png"] },
    });
  });
});
