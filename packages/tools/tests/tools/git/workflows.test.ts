import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  gitIgnoreChecker,
  gitignoreBuilder,
  gitCommandBuilder,
  gitBranchNamer,
  gitDiffViewer,
  gitCommitMessage,
  conventionalCommits,
  changelogParser,
} from "../../../src/tools/git";

describe("repository-relative ignore patterns", () => {
  it.each([
    ["*.log\n!important.log", "logs/other.log", true],
    ["*.log\n!important.log", "logs/important.log", false],
    ["tmp/\n!tmp/report.txt", "tmp/report.txt", true],
    ["tmp/*\n!tmp/report.txt", "tmp/report.txt", false],
    ["/dist/", "src/dist/file", false],
    ["dist/", "src/dist/file", true],
    ["dist/", "dist", false],
    ["dist/", "dist/", true],
    ["src/tmp", "lib/src/tmp", false],
    ["src/**/out", "src/out/test", true],
    ["src/**/out", "src/a/b/out/test", true],
    ["**/temp", "temp", true],
    ["logs/**", "logs/", false],
    ["logs/**", "logs/last", true],
    ["file[0-9].log", "file3.log", true],
    ["a+b.txt", "ab.txt", false],
    ["a+b.txt", "a+b.txt", true],
    ["\\#report", "#report", true],
    ["\\!keep", "!keep", true],
    ["notes\\ ", "notes ", true],
  ] as const)("checks pattern %#", async (input, filePath, ignored) => {
    const result = await executeTool<{ output: string }>(
      gitIgnoreChecker,
      { input },
      { filePath }
    );
    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data.output.split("\n")[1]).toBe(
        "Status: " + (ignored ? "IGNORED" : "NOT IGNORED")
      );
  });
  it("keeps a custom rule ending in an escaped space", async () => {
    const result = await executeTool<{ output: string }>(gitignoreBuilder, {
      custom: "notes\\ ",
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data.output.endsWith("notes\\ ")).toBe(true);
  });
});

describe("reviewable Git text", () => {
  it("renders quoted paths, option-like filenames and commit messages as literal text", async () => {
    expect(
      await executeTool(gitCommandBuilder, {
        action: "commit",
        files: '"docs/a b.txt" -x',
        message: 'report "$App"',
      })
    ).toMatchObject({
      success: true,
      data: {
        output:
          'git add -- "docs/a b.txt" -x && git commit -m "report \\"\\$App\\""',
      },
    });
  });
  it("puts diff options before the path separator", async () => {
    expect(
      await executeTool(gitCommandBuilder, {
        action: "diff",
        files: '"old file.ts"',
        flags: "--stat",
        branch: "main",
      })
    ).toMatchObject({
      success: true,
      data: { output: 'git diff main --stat -- "old file.ts"' },
    });
  });
  it("catches a missing closing path quote", async () => {
    expect(
      await executeTool(gitCommandBuilder, {
        action: "diff",
        files: '"old file.ts',
      })
    ).toMatchObject({ success: false });
  });
  it("keeps non-Latin letters and normalizes issue separators", async () => {
    expect(
      await executeTool(gitBranchNamer, {
        description: "Sécurité 東京",
        issueNumber: "BUG 1",
      })
    ).toMatchObject({
      success: true,
      data: {
        output:
          "# Branch Name Suggestions\n\n1. feature/BUG-1-sécurité-東京\n2. feature/BUG-1",
      },
    });
    expect(
      await executeTool(gitBranchNamer, { description: "---" })
    ).toMatchObject({ success: false });
  });
  it("preserves acronyms and separates a pasted body from its subject", async () => {
    expect(
      await executeTool(gitCommitMessage, {
        input: "API response details\nKeep error IDs.",
      })
    ).toMatchObject({
      success: true,
      data: { output: "feat: API response details\n\nKeep error IDs." },
    });
  });
  it("leaves named ticket references intact and groups author trailers", async () => {
    expect(
      await executeTool(conventionalCommits, {
        description: "add exports",
        issues: "42, OPS-7",
        coAuthors: "A\n\nB",
      })
    ).toMatchObject({
      success: true,
      data: {
        output:
          "feat: add exports\n\nRefs: #42, OPS-7\n\nCo-authored-by: A\nCo-authored-by: B",
      },
    });
  });
  it("supports a compact zero-context patch", async () => {
    expect(
      await executeTool(
        gitDiffViewer,
        { input1: "a\nb\nc\n", input2: "a\nB\nc\n" },
        { context: 0 }
      )
    ).toMatchObject({
      success: true,
      data: {
        patch: "--- a/file.txt\n+++ b/file.txt\n@@ -2,1 +2,1 @@\n-b\n+B\n",
      },
    });
  });
  it("separates a prerelease version from a date and skips example headings", async () => {
    const input =
      "## 2.3.0-beta.1 - 2025-03-02\n### Added\n- one\n~~~\n## 3.0.0\n- example\n~~~\n## Other\n- unrelated";
    const result = await executeTool<{ output: string }>(changelogParser, {
      input,
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(JSON.parse(result.data.output)).toMatchObject({
        latestVersion: "2.3.0-beta.1",
        totalReleases: 1,
        releases: [{ date: "2025-03-02", changes: { Added: ["one"] } }],
      });
  });
});
