import { expect, it } from "vitest";
import { getToolById } from "@utils-live/tools";
import { allPosts } from "@/lib/blog";

it("links each blog guide to registered tools", () => {
  for (const post of allPosts) {
    for (const { href } of post.ctaTools) {
      expect(href).toMatch(/^\/tools\//);
      expect(
        getToolById(href.slice("/tools/".length)),
        `${post.slug}: ${href}`
      ).toBeDefined();
    }
  }
});
