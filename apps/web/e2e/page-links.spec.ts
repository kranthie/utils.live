import { expect, test } from "./browser-test";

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
    ["/en/tools", "tools"],
    ["/en/tools/json", "json/index"],
    ["/en/tools/json/formatter", "json/formatter"],
    ["/en/blog", "guides/index"],
    ["/en/blog/regex-tester-guide", "guides/regex-tester-guide"],
    ["/en/contact", "contact"],
    ["/en/about", "about"],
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
          languages: Array.from(
            doc.querySelectorAll('link[rel="alternate"][hreflang]'),
            (link) => [link.getAttribute("hreflang"), link.getAttribute("href")]
          ).sort(),
          image: content('meta[property="og:image"]'),
          twitter: content('meta[name="twitter:image"]'),
        };
      },
      await route.text()
    );
    const png = "https://utils.live/og/" + image + ".png";
    // The metadata points to production. Inspect the file on the exact
    // deployment under test, including when testing a preview.
    if (
      process.env.PLAYWRIGHT_STATIC_EXPORT ||
      process.env.PLAYWRIGHT_BASE_URL
    ) {
      const preview = await page.request.get(new URL(png).pathname);
      expect(preview.status(), png).toBe(200);
      expect(preview.headers()["content-type"]).toMatch(/^image\/png\b/);
      const bytes = await preview.body();
      expect(bytes.subarray(1, 4).toString()).toBe("PNG");
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
        1200, 630,
      ]);
    }
    expect(tags, path).toEqual({
      canonical: url,
      openGraph: url,
      languages: [
        ["en", url],
        ["x-default", url],
      ],
      image: png,
      twitter: png,
    });
  }
});

test("referral parameters stay out of the public URL", async ({ page }) => {
  const response = await page.goto("/en?ref=example");
  expect(response?.status()).toBe(200);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://utils.live/en"
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    "https://utils.live/en"
  );
});
