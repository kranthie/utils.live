import { expect, it } from "vitest";
import { createHash } from "node:crypto";
import { getToolById } from "@utils-live/tools";
import { allPosts } from "@/lib/blog";
import { guideOutline } from "@/lib/blog/outline";
import { highlightSnippet } from "@/lib/snippet-syntax";
import { sectionId } from "@/lib/section-id";

it("links the guide to reproducible SHA-256 text examples, including a real trailing LF", () => {
  const source = allPosts.find(
    (post) => post.slug === "sha256-hash-generator-guide"
  )!.content;
  const tool = getToolById("crypto/sha256-hash")!;
  const examples = tool.meta.examples ?? [];
  const expected = ["hello", "hello!", "hello\n"];
  const digests = expected.map((input) =>
    createHash("sha256").update(input, "utf8").digest("hex")
  );
  expect(source.match(/^[a-f0-9]{64}$/gm)).toEqual(digests);
  const names = new Set<string>();
  const linked = examples.filter(({ title }) => {
    const fragment = sectionId(title, names);
    return source.includes(`/en/tools/${tool.meta.id}#example-${fragment})`);
  });
  expect(linked.map(({ input }) => input)).toEqual(expected);
  expect(linked.map(({ output }) => output)).toEqual(digests);
});

it("keeps unique, stable section links and ignores headings in fenced code", () => {
  const content = [
    "## Start here",
    "~~~md",
    "## Example heading",
    "~~~",
    "## Start here",
    "## Use `JSON.parse`",
  ].join("\n");
  expect(guideOutline(content)).toEqual([
    { line: 1, id: "start-here", title: "Start here" },
    { line: 5, id: "start-here-2", title: "Start here" },
    { line: 6, id: "use-json-parse", title: "Use JSON.parse" },
  ]);
  for (const post of allPosts) {
    const headings = guideOutline(post.content);
    expect(headings.length, post.slug).toBeGreaterThan(0);
    expect(new Set(headings.map(({ id }) => id)).size, post.slug).toBe(
      headings.length
    );
  }
});

it("keeps markup in snippets as literal text and handles missing grammars", () => {
  const value =
    '<script>throw new Error("example")</script> & <button>hi</button>';
  const doc = new DOMParser().parseFromString(
    highlightSnippet(value, "html")!,
    "text/html"
  );
  expect(doc.body.textContent).toBe(value);
  expect(doc.querySelector("button,script")).toBeNull();
  expect(doc.querySelector("span")).not.toBeNull();
  expect(highlightSnippet(value, "unsupported-format")).toBeNull();
  expect(highlightSnippet('{"count":12}', "json")).toContain("hljs-number");
});
