import { expect, it } from "vitest";
import { allPosts } from "@/lib/blog";
import { guideOutline } from "@/lib/blog/outline";
import { highlightSnippet } from "@/lib/snippet-syntax";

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
