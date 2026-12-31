import { describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { chapters } from "@/lib/tools/field-notes";
import { defaultLocale, locales } from "@/i18n/config";
import { buildAlternates } from "@/lib/alternates";
import { allPosts } from "@/lib/blog";
import { pageUrl, siteOrigin } from "@/lib/page-url";
import {
  generateBreadcrumbJsonLd,
  generateCategoryItemListJsonLd,
  generateOrganizationJsonLd,
  generateToolJsonLd,
  generateWebsiteJsonLd,
} from "@/lib/seo/json-ld";
import { getAllToolCards, getCategorySummaries } from "@/lib/tools/get-tool";

describe("public page URLs", () => {
  it("normalizes incoming route paths and leaves search terms and fragments out of canonicals", () => {
    expect(pageUrl("en", "/")).toBe(`${siteOrigin}/en`);
    expect(pageUrl("fr", "tools/json/formatter/")).toBe(
      `${siteOrigin}/fr/tools/json/formatter`
    );
    expect(buildAlternates("en", "/tools/?q=json#categories")).toMatchObject({
      canonical: `${siteOrigin}/en/tools`,
      languages: {
        en: `${siteOrigin}/en/tools`,
        "x-default": `${siteOrigin}/${defaultLocale}/tools`,
      },
    });
  });

  it.each([
    ["https://preview.utils-live.pages.dev/", "https://utils.live"],
    ["https://utils-live.pages.dev", "https://utils.live"],
    ["https://example.org/", "https://example.org"],
  ])(
    "resolves an app URL of %s to the public origin",
    async (appUrl, origin) => {
      vi.stubEnv("NEXT_PUBLIC_APP_URL", appUrl);
      vi.resetModules();
      try {
        const urls = await import("@/lib/page-url");
        expect(urls.siteOrigin).toBe(origin);
        expect(urls.pageUrl("en", "/blog/")).toBe(`${origin}/en/blog`);
      } finally {
        vi.unstubAllEnvs();
        vi.resetModules();
      }
    }
  );

  it("lists each canonical once, with matching language links and only known dates", () => {
    const routes = [
      "",
      "/about",
      "/contact",
      "/blog",
      "/tools",
      ...allPosts.map((post) => `/blog/${post.slug}`),
      ...getCategorySummaries().map(({ id }) => `/tools/${id}`),
      ...getAllToolCards().map(({ id }) => `/tools/${id}`),
    ];
    const entries = sitemap();
    const byUrl = new Map(entries.map((entry) => [entry.url, entry]));
    const revisedTools = new Set([
      "/tools/math/prime-checker",
      "/tools/encoding/charset-detector",
      "/tools/crypto/sha256-hash",
    ]);
    expect(byUrl.size).toBe(entries.length);
    expect(entries).toHaveLength(routes.length * locales.length);
    for (const locale of locales) {
      for (const path of routes) {
        const url = `${siteOrigin}/${locale}${path}`;
        const entry = byUrl.get(url);
        expect(entry?.alternates?.languages).toEqual(
          buildAlternates(locale, path).languages
        );
        const post = allPosts.find((p) => path === `/blog/${p.slug}`);
        const updatedContent =
          path === "/tools" || path.startsWith("/tools/") || path === "/about";
        let expectedDate = post?.updatedAt ?? post?.publishedAt;
        if (updatedContent) expectedDate = "2026-12-29";
        if (locale === "en" && revisedTools.has(path))
          expectedDate = "2026-12-30";
        const [, group, category, tool] = path.split("/");
        if (locale === "en" && group === "tools" && category && tool) {
          const date = chapters[category]?.updated;
          if (date && date > (expectedDate ?? "")) expectedDate = date;
        }
        expect(entry?.lastModified, url).toBe(expectedDate);
      }
    }
    expect(robots()).toMatchObject({
      host: siteOrigin,
      sitemap: `${siteOrigin}/sitemap.xml`,
    });
  });

  it("localizes structured page links, retaining the search template and shared image path", () => {
    const locale = "fr";
    const home = `${siteOrigin}/fr`;
    const tool = {
      id: "json/formatter",
      name: "Formater le JSON",
      description: "Format JSON",
    };
    expect(generateWebsiteJsonLd(locale)).toMatchObject({
      url: home,
      potentialAction: {
        target: { urlTemplate: `${home}/tools?q={search_term_string}` },
      },
    });
    expect(generateOrganizationJsonLd(locale).url).toBe(home);
    expect(generateToolJsonLd(locale, tool)).toMatchObject({
      name: tool.name,
      url: `${home}/tools/json/formatter`,
      image: `${siteOrigin}/og/json/formatter.png`,
    });
    const category = generateCategoryItemListJsonLd(
      locale,
      "json",
      "JSON",
      "JSON tools",
      [tool]
    );
    expect(category.url).toBe(`${home}/tools/json`);
    expect(category.itemListElement[0]?.url).toBe(
      `${home}/tools/json/formatter`
    );
    const crumbs = generateBreadcrumbJsonLd(locale, [
      { label: "Accueil", href: "/" },
      { label: "Outils", href: "/tools" },
      { label: "JSON", href: "/tools/json/" },
      { label: tool.name },
    ]);
    expect(crumbs.itemListElement.map((entry) => entry.item)).toEqual([
      home,
      `${home}/tools`,
      `${home}/tools/json`,
      undefined,
    ]);
  });
});
