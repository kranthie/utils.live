import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { asciidocToMd } from "../../../src/tools/markdown/asciidoc-to-md";
import { jiraToMarkdown } from "../../../src/tools/markdown/from-jira";
import { markdownImageExtractor } from "../../../src/tools/markdown/image-extractor";
import { markdownLinkChecker } from "../../../src/tools/markdown/link-checker";
import { markdownLinkExtractor } from "../../../src/tools/markdown/link-extractor";
import { textileToMd } from "../../../src/tools/markdown/textile-to-md";
import { markdownToConfluence } from "../../../src/tools/markdown/to-confluence";
import { markdownToJira } from "../../../src/tools/markdown/to-jira";
import { markdownToSlack } from "../../../src/tools/markdown/to-slack";

describe("Markdown conversion fidelity", () => {
  it.each([jiraToMarkdown, textileToMd])(
    "keeps headings separate from numbered steps in $meta.name",
    async (tool) => {
      expect(
        await executeTool(tool, { input: "h2. Setup\n# Install" })
      ).toMatchObject({
        success: true,
        data: { output: "## Setup\n1. Install" },
      });
    }
  );
  it("leaves valid destinations in AsciiDoc links", async () => {
    expect(
      await executeTool(asciidocToMd, {
        input: "See https://example.org[our guide].",
      })
    ).toMatchObject({
      success: true,
      data: { output: "See [our guide](https://example.org)." },
    });
  });

  it.each([markdownToConfluence, markdownToJira])(
    "converts bold, italic and code exactly once in $meta.name",
    async (tool) => {
      const opening =
        tool === markdownToJira ? "{code:sh}" : "{code:language=sh}";
      const input =
        "**Bold** and *italic*.\n\n- Item\n  - Child\n\n```sh\n# comment\n$& **literal**\n```";
      expect(await executeTool(tool, { input })).toMatchObject({
        success: true,
        data: {
          output:
            "*Bold* and _italic_.\n\n* Item\n** Child\n\n" +
            opening +
            "\n# comment\n$& **literal**\n{code}",
        },
      });
    }
  );
  it("keeps Jira code out of Markdown substitutions", async () => {
    expect(
      await executeTool(jiraToMarkdown, {
        input: "{code:sh}\n# note\n*answer*\n{code}",
      })
    ).toMatchObject({
      success: true,
      data: { output: "```sh\n# note\n*answer*\n```" },
    });
  });
  it("uses a labeled link for Slack images and restores literal dollar signs", async () => {
    expect(
      await executeTool(markdownToSlack, {
        input: "![alt](img.png) **bold** *italic* `$&`",
      })
    ).toMatchObject({
      success: true,
      data: { output: "<img.png|alt> *bold* _italic_ `$&`" },
    });
  });

  it("extracts links in document order and excludes image, code and relative path domains", async () => {
    const input =
      "[docs][guide] ![logo](img.png) `[sample](test)` [more](https://example.org/Entry_(guide))\n\n[guide]: docs/start.md";
    expect(await executeTool(markdownLinkExtractor, { input })).toMatchObject({
      success: true,
      data: {
        count: 2,
        uniqueUrls: ["docs/start.md", "https://example.org/Entry_(guide)"],
        uniqueDomains: ["example.org"],
      },
    });
  });

  it("extracts HTML attributes independently of order and ignores fenced image examples", async () => {
    const input =
      "```\n![skip](sample.jpg)\n```\n<img alt='Map' src='one.png' title='North'>\n<img title='South' alt='Photo' src='two.png'>";
    expect(await executeTool(markdownImageExtractor, { input })).toMatchObject({
      success: true,
      data: {
        count: 2,
        images: [
          { alt: "Map", src: "one.png", title: "North" },
          { alt: "Photo", src: "two.png", title: "South" },
        ],
      },
    });
  });

  it("checks complete URLs without code samples, title text or false HTTP validity", async () => {
    const input =
      '~~~\n[skip](example.md)\n~~~\n[Wiki](https://example.org/Title_(film) "Title")\n[broken](http://)';
    expect(await executeTool(markdownLinkChecker, { input })).toMatchObject({
      success: true,
      data: {
        totalLinks: 2,
        links: [
          { line: 4, url: "https://example.org/Title_(film)", valid: true },
          { line: 5, valid: false },
        ],
      },
    });
  });

  for (const tool of [
    asciidocToMd,
    jiraToMarkdown,
    textileToMd,
    markdownToConfluence,
    markdownToJira,
    markdownToSlack,
  ]) {
    it("reproduces the displayed " + tool.meta.name + " example", async () => {
      const example = tool.meta.examples![0]!;
      expect(
        await executeTool(tool, { input: example.input }, example.options)
      ).toMatchObject({ success: true, data: { output: example.output } });
    });
  }
});
