import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { buildAlternates } from "@/lib/alternates";
import { allPosts } from "@/lib/blog";
import { getAllToolCards, getCategorySummaries } from "@/lib/tools/get-tool";

export const dynamic = "force-static";

const highTrafficTools = new Set([
  "encoding/base64-decode",
  "encoding/base64-encode",
  "json/formatter",
  "identifiers/uuid-v4-generator",
  "regex/regex-tester",
  "crypto/md5-hash",
  "crypto/sha256-hash",
  "jwt/jwt-decoder",
  "encoding/url-encode",
  "encoding/url-decode",
]);

type Page = Pick<
  MetadataRoute.Sitemap[number],
  "changeFrequency" | "priority" | "lastModified"
> & { path: string };

export default function sitemap(): MetadataRoute.Sitemap {
  // Only the guides have a known content date. A deploy can leave every other
  // page unchanged, so omit lastModified on those routes.
  const pages: Page[] = [
    { path: "/", changeFrequency: "weekly", priority: 1 },
    { path: "/tools", changeFrequency: "daily", priority: 0.9 },
    { path: "/about", changeFrequency: "monthly", priority: 0.6 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
    { path: "/blog", changeFrequency: "weekly", priority: 0.7 },
    ...allPosts.map(
      (post): Page => ({
        path: `/blog/${post.slug}`,
        lastModified: post.publishedAt,
        changeFrequency: "monthly",
        priority: 0.6,
      })
    ),
    ...getCategorySummaries().map(
      (category): Page => ({
        path: category.href,
        changeFrequency: "weekly",
        priority: 0.8,
      })
    ),
    ...getAllToolCards().map(
      (tool): Page => ({
        path: tool.href,
        changeFrequency: "weekly",
        priority: highTrafficTools.has(tool.id) ? 0.9 : 0.75,
      })
    ),
  ];

  return locales.flatMap((locale) =>
    pages.map(({ path, ...metadata }) => {
      const { canonical, languages } = buildAlternates(locale, path);
      return { url: canonical, alternates: { languages }, ...metadata };
    })
  );
}
