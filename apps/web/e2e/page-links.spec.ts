import { expect, test } from "@playwright/test";

// Inspect the HTML a browser receives before hydration, without running
// analytics, prefetching routes or loading editors on the sampled pages.
test.use({ javaScriptEnabled: false });

test("sitemap and sharing links use the direct public URL for each type of page", async ({
  page,
}) => {
  const response = await page.goto("/sitemap.xml");
  if (!response) throw new Error("Missing sitemap response");
  expect(response.request().redirectedFrom()).toBeNull();
  expect(response.status()).toBe(200);
  const urls = await page.evaluate(
    (xml) => {
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      return Array.from(
        doc.getElementsByTagName("loc"),
        (tag) => tag.textContent ?? ""
      );
    },
    await response.text()
  );
  expect(urls.length).toBeGreaterThan(700);
  expect(new Set(urls).size).toBe(urls.length);
  expect(
    urls.filter(
      (url) => !url.startsWith("https://utils.live/en") || url.endsWith("/")
    )
  ).toEqual([]);

  for (const [path, image] of [
    ["/en", "default"],
    ["/en/tools", "default"],
    ["/en/tools/json", "json/index"],
    ["/en/tools/json/formatter", "json/formatter"],
    ["/en/blog", "default"],
    ["/en/blog/regex-tester-guide", "default"],
    ["/en/contact", "default"],
    ["/en/about", "default"],
  ] as const) {
    const url = "https://utils.live" + path;
    expect(urls).toContain(url);
    const route = await page.goto(path, { waitUntil: "domcontentloaded" });
    if (!route) throw new Error("Missing response for " + path);
    expect(route.request().redirectedFrom(), path).toBeNull();
    expect(route.status(), path).toBe(200);
    const tags = await page.evaluate(
      (html) => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const content = (selector: string): string | null | undefined =>
          doc.querySelector(selector)?.getAttribute("content");
        return {
          canonical: doc
            .querySelector('link[rel="canonical"]')
            ?.getAttribute("href"),
          openGraph: content('meta[property="og:url"]'),
          image: content('meta[property="og:image"]'),
          twitter: content('meta[name="twitter:image"]'),
        };
      },
      await route.text()
    );
    const png = "https://utils.live/og/" + image + ".png";
    expect(tags, path).toEqual({
      canonical: url,
      openGraph: url,
      image: png,
      twitter: png,
    });
  }
});
