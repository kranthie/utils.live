import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { buildAlternates } from "@/lib/alternates";
import { allPosts } from "@/lib/blog";
import { getAllToolCards, getCategorySummaries } from "@/lib/tools/get-tool";
import { toolNotes } from "@/lib/tools/tool-notes";

export const dynamic = "force-static";

// UTC publication dates for substantial content changes. Keep them fixed
// across rebuilds. A more recent guide revision overrides the catalog date.
const catalogCopyUpdated = "2026-12-29"; // Directory and category summaries
const toolContentUpdated = "2026-12-29"; // Field reference, examples and local processing details
const aboutUpdated = "2026-12-29"; // What the local settings and counters retain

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
> & { path: string; toolId?: string };

export default function sitemap(): MetadataRoute.Sitemap {
  // Omit lastModified where there is no known content date.
  const pages: Page[] = [
    { path: "/", changeFrequency: "weekly", priority: 1 },
    {
      path: "/tools",
      lastModified: catalogCopyUpdated,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      path: "/about",
      lastModified: aboutUpdated,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
    { path: "/blog", changeFrequency: "weekly", priority: 0.7 },
    ...allPosts.map(
      (post): Page => ({
        path: `/blog/${post.slug}`,
        lastModified: post.updatedAt ?? post.publishedAt,
        changeFrequency: "monthly",
        priority: 0.6,
      })
    ),
    ...getCategorySummaries().map(
      (category): Page => ({
        path: category.href,
        lastModified: catalogCopyUpdated,
        changeFrequency: "weekly",
        priority: 0.8,
      })
    ),
    ...getAllToolCards().map(
      (tool): Page => ({
        path: tool.href,
        toolId: tool.id,
        lastModified: toolContentUpdated,
        changeFrequency: "weekly",
        priority: highTrafficTools.has(tool.id) ? 0.9 : 0.75,
      })
    ),
  ];

  return locales.flatMap((locale) =>
    pages.map(({ path, toolId, ...metadata }) => {
      const { canonical, languages } = buildAlternates(locale, path);
      const revision = toolId && toolNotes(locale, toolId)?.updated;
      if (revision && revision > toolContentUpdated) {
        metadata.lastModified = revision;
      }
      return { url: canonical, alternates: { languages }, ...metadata };
    })
  );
}
