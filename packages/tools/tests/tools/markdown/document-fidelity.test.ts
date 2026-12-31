import { describe, expect, it } from "vitest";
import { marked, type Tokens } from "marked";
import { executeTool } from "../../../src/core/executor";
import { markdownEscaper } from "../../../src/tools/markdown/escaper";
import { markdownFormatter } from "../../../src/tools/markdown/formatter";
import { frontmatterEditor } from "../../../src/tools/markdown/frontmatter-editor";
import { markdownLinter } from "../../../src/tools/markdown/linter";
import { markdownTableFormatter } from "../../../src/tools/markdown/table-formatter";
import { markdownTableGenerator } from "../../../src/tools/markdown/table-generator";
import { markdownTocGenerator } from "../../../src/tools/markdown/toc-generator";
import { markdownToPlainText } from "../../../src/tools/markdown/to-plain-text";

const fence = [
  "~~~~md",
  "#Sample   ",
  "```",
  "\tcode  ",
  "~~~",
  "",
  "",
  "",
  "~~~~",
].join("\r\n");

describe("Markdown document fidelity", () => {
  it("keeps longer fences intact, separates blocks, and preserves hard breaks and C# headings", async () => {
    const input = "## C#\r\nStudio  \r\nDesk\r\n" + fence + "\r\nAfter";
    const formatted =
      "## C#\r\n\r\nStudio  \r\nDesk\r\n\r\n" + fence + "\r\n\r\nAfter\r\n";
    for (const source of [input, formatted]) {
      expect(
        await executeTool(markdownFormatter, { input: source })
      ).toMatchObject({ success: true, data: { formatted } });
    }
  });

  it("retains every line inside an unfinished code example", async () => {
    const input = "````md\n#NoSpace\n```\n# Next  \n\n\n\n";
    expect(await executeTool(markdownFormatter, { input })).toMatchObject({
      success: true,
      data: { formatted: input },
    });
  });

  it("lints prose after a fence at the original source line", async () => {
    const input = "Address  \r\nCity\r\n" + fence + "\r\n#Missing\r\n";
    expect(await executeTool(markdownLinter, { input })).toMatchObject({
      success: true,
      data: {
        valid: false,
        issues: [{ line: 12, rule: "no-missing-space-header" }],
      },
    });
  });

  it("skips fenced headings and assigns distinct Unicode anchors", async () => {
    const input =
      "# Café\r\n" + fence + "\r\n## Café\r\n## Café-1\r\n## 東京\r\n## C#";
    expect(await executeTool(markdownTocGenerator, { input })).toMatchObject({
      success: true,
      data: {
        headings: [
          { slug: "café" },
          { slug: "café-1" },
          { slug: "café-1-1" },
          { slug: "東京" },
          { text: "C#" },
        ],
      },
    });
  });

  it("escapes each selected character once, even when the selection contains duplicates", async () => {
    expect(
      await executeTool(
        markdownEscaper,
        { input: "A\\B|C" },
        { characters: ["\\", "\\", "|", "|"] }
      )
    ).toMatchObject({
      success: true,
      data: { output: "A\\\\B\\|C", escapedCount: 2 },
    });
  });

  it("preserves edge cells, empty cells and escaped pipes without formatting a code sample", async () => {
    const code = "```md\n| Keep |\n| --- |\n```";
    const input =
      code + "\n\nName | Note | Qty\n---|---|---:\nOat | a\\|b | 10\nTea || 20";
    const result = await executeTool<{
      output: string;
      tablesFormatted: number;
    }>(markdownTableFormatter, { input });
    expect(result).toMatchObject({
      success: true,
      data: { tablesFormatted: 1 },
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output.startsWith(code)).toBe(true);
    const [token] = marked.lexer(result.data.output.slice(code.length).trim());
    if (token?.type !== "table") throw new Error("Missing table");
    const table = token as Tokens.Table;
    expect(table.header.map((cell: { text: string }) => cell.text)).toEqual([
      "Name",
      "Note",
      "Qty",
    ]);
    expect(
      table.rows.map((row: { text: string }[]) => row.map((cell) => cell.text))
    ).toEqual([
      ["Oat", "a|b", "10"],
      ["Tea", "", "20"],
    ]);
    expect(table.align).toEqual(["left", "left", "right"]);
    expect(
      await executeTool(markdownTableFormatter, { input: result.data.output })
    ).toMatchObject({ success: true, data: result.data });
  });

  it("rejects a mismatched delimiter row without eating nearby prose", async () => {
    const input = "Text | Another | Value\n---|---\nUnrelated | sentence";
    expect(await executeTool(markdownTableFormatter, { input })).toMatchObject({
      success: true,
      data: { output: input, tablesFormatted: 0 },
    });
  });

  it("keeps overflow columns and multiline cells on one physical table row", async () => {
    const generated = await executeTool<{ output: string }>(
      markdownTableGenerator,
      { headers: ["Key"], rows: [["a|b", "top\r\nbottom"], ["end"]] }
    );
    expect(generated).toMatchObject({
      success: true,
      data: { rowCount: 2, columnCount: 2 },
    });
    if (!generated.success) throw new Error(generated.error.message);
    expect(generated.data.output.split("\n")).toHaveLength(4);
    expect(generated.data.output).toContain("| a\\|b | top<br>bottom |");
  });

  it("round-trips comments, quoted IDs, dates, and line endings when no fields change", async () => {
    const input =
      "---\r\n# Imported\r\nid: '0012'\r\ndate: 2026-02-10 # local\r\n---\r\n\r\n# Body\r\n";
    expect(await executeTool(frontmatterEditor, { input })).toMatchObject({
      success: true,
      data: { output: input, frontmatter: { id: "0012", date: "2026-02-10" } },
    });
    expect(
      await executeTool(
        frontmatterEditor,
        { input },
        { updates: { id: "0012" }, remove: ["missing"] }
      )
    ).toMatchObject({ success: true, data: { output: input } });
  });

  it("preserves inline comments and types across a real edit", async () => {
    const input =
      "---\r\ntitle: 'Before' # UI\r\ndate: 2026-02-10\r\ndraft: true\r\n---\r\nBody";
    const updates = { title: "After", draft: false };
    expect(
      await executeTool(frontmatterEditor, { input }, { updates })
    ).toMatchObject({
      success: true,
      data: {
        output: input.replace("Before", "After").replace("true", "false"),
        frontmatter: updates,
        content: "Body",
      },
    });
  });

  it("leaves YAML comments untouched and removes fenced code from prose excerpts", async () => {
    const header = "---\n#Imported\ntitle: '001'\n---\n";
    expect(
      await executeTool(markdownFormatter, { input: header + "#Title\nBody" })
    ).toMatchObject({
      success: true,
      data: { formatted: header + "# Title\n\nBody\n" },
    });
    expect(
      await executeTool(markdownToPlainText, {
        input: "Intro\n~~~js\n# Hidden\n~~~\nEnd",
      })
    ).toMatchObject({ success: true, data: { output: "Intro\nEnd" } });
  });

  it("recognizes an empty metadata block and leaves prose between rules in place", async () => {
    const input = "---\n---\n\nText\n---\nMore\n---\nEnd";
    expect(await executeTool(frontmatterEditor, { input })).toMatchObject({
      success: true,
      data: {
        output: input,
        content: "\nText\n---\nMore\n---\nEnd",
        hasFrontmatter: true,
      },
    });
    const plain = await executeTool<{ output: string }>(markdownToPlainText, {
      input: "Start\n---\nMore\n---\nEnd",
    });
    if (!plain.success) throw new Error(plain.error.message);
    expect(plain.data.output).toContain("More");
  });
});
