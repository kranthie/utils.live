import { describe, it, expect } from "vitest";
import { applyPatch } from "diff";
import { gitDiffViewer } from "../../../src/tools/git/git-diff-viewer";
import { executeTool } from "../../../src/core/executor";

describe("gitDiffViewer", () => {
  describe("meta", () => {
    it("should have correct metadata", () => {
      expect(gitDiffViewer.meta.id).toBe("git/git-diff-viewer");
      expect(gitDiffViewer.meta.category).toBe("git");
    });
  });

  describe("execute", () => {
    it.each([
      ["first\nlast\n", "first\nnew\nlast\n"],
      ["α\nβ", "α\nγ"],
      ["abc", "abc\n"],
      ["line1\r\nsecond\r\n", "line1\r\nthird\r\n"],
    ])("applies a unified patch to %s", async (input1, input2) => {
      const result = await executeTool(
        gitDiffViewer,
        { input1, input2 },
        { filename: "src/config.js" }
      );
      expect(result.success).toBe(true);
      if (!result.success) throw new Error(result.error.message);
      const patch = (result.data as { patch: string }).patch;
      expect(patch).toMatch(
        /^--- a\/src\/config\.js\n\+\+\+ b\/src\/config\.js\n@@/
      );
      expect(applyPatch(input1, patch)).toBe(input2);
    });
    it("keeps final newline markers attached to their own side after earlier changes", async () => {
      const result = await executeTool(gitDiffViewer, {
        input1: "first\nsame\nold",
        input2: "changed\nsame\nnew",
      });
      if (!result.success) throw new Error(result.error.message);
      expect(result.data).toMatchObject({
        patch:
          "--- a/file.txt\n+++ b/file.txt\n@@ -1,3 +1,3 @@\n-first\n+changed\n same\n-old\n\\ No newline at end of file\n+new\n\\ No newline at end of file\n",
      });
    });
    it("separates distant changes and keeps context numbers in sync", async () => {
      const middle = "1\n2\n3\n4\n5\n6\n7\n8\n9\n";
      const input1 = "first\n" + middle + "last\n";
      const input2 = "new\nfirst\n" + middle;
      const result = await executeTool(gitDiffViewer, { input1, input2 });
      if (!result.success) throw new Error(result.error.message);
      const patch = (result.data as { patch: string }).patch;
      expect(patch).toContain("@@ -1,3 +1,4 @@");
      expect(patch).toContain("@@ -8,4 +9,3 @@");
      expect(applyPatch(input1, patch)).toBe(input2);
    });
    it.each(["/abs", "../file", "a\nb", "foo/.git/config"])(
      "rejects invalid file names",
      async (filename) => {
        expect(
          await executeTool(
            gitDiffViewer,
            { input1: "a", input2: "b" },
            { filename }
          )
        ).toMatchObject({ success: false });
      }
    );
    it("should pass through original and modified content", async () => {
      const result = await executeTool(gitDiffViewer, {
        input1: "line1\nline2\nline3",
        input2: "line1\nmodified\nline3",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const data = result.data as Record<string, unknown>;
        expect(data.original).toBe("line1\nline2\nline3");
        expect(data.modified).toBe("line1\nmodified\nline3");
      }
    });

    it("should handle identical content", async () => {
      const result = await executeTool(gitDiffViewer, {
        input1: "hello world",
        input2: "hello world",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const data = result.data as Record<string, unknown>;
        expect(data.original).toBe("hello world");
        expect(data.modified).toBe("hello world");
      }
    });

    it("should handle empty inputs", async () => {
      const result = await executeTool(gitDiffViewer, {
        input1: "",
        input2: "",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const data = result.data as Record<string, unknown>;
        expect(data.original).toBe("");
        expect(data.modified).toBe("");
      }
    });

    it("should preserve content unchanged", async () => {
      const result = await executeTool(gitDiffViewer, {
        input1: "old content",
        input2: "new content",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const data = result.data as Record<string, unknown>;
        expect(data.original).toBe("old content");
        expect(data.modified).toBe("new content");
      }
    });
  });
});
