import { expect, test, type Page } from "./browser-test";

const path = "/en/tools/diagram/qr-code-generator";

function canvas(page: Page): Promise<string> {
  return page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue("--canvas")
      .trim()
  );
}

async function stage(
  page: Page,
  mode: "abort" | "empty" | "offline" | "normal",
  pathname = path,
  marker = "--canvas:"
): Promise<{
  counts: { pages: number; originals: number; retries: number };
  resume: () => void;
}> {
  const counts = { pages: 0, originals: 0, retries: 0 };
  let resume!: () => void;
  const wait = new Promise<void>((done) => {
    resume = done;
  });
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === pathname) counts.pages++;
  });
  await page.route(
    /\/_next\/static\/chunks\/[^/]+\.css(\?.*)?$/,
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.searchParams.has("style-retry")) {
        counts.retries++;
        expect(url.searchParams.toString()).toBe("style-retry=1");
        expect(request.headers()["referer"]).toBeUndefined();
        if (mode === "offline") return route.abort("aborted");
        if (mode === "abort") await wait;
        return route.continue();
      }
      const response = await route.fetch();
      if ((await response.text()).includes(marker)) {
        counts.originals++;
        if (mode === "empty")
          return route.fulfill({
            status: 200,
            contentType: "text/css",
            body: "",
          });
        if (mode !== "normal") return route.abort("aborted");
      }
      return route.fulfill({ response });
    }
  );
  return { counts, resume };
}

test("a canceled stylesheet recovers without reloading, losing a draft or disclosing the page URL", async ({
  page,
}) => {
  const { counts, resume } = await stage(page, "abort");
  const url = path + "?example=brief#input";
  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await expect.poll(() => counts.retries).toBe(1);
    await expect(page.locator("#startup-notice[data-ready]")).toBeAttached();
    expect(await canvas(page)).toBe("");
    const field = page.locator("#gen-text");
    await field.fill("Working draft");
    resume();
    await expect.poll(() => canvas(page)).not.toBe("");
    await expect(field).toHaveValue("Working draft");
    await expect(field).toBeFocused();
    await expect(page.getByRole("button", { name: "Test scan" })).toBeVisible();
    await expect(page.locator("#startup-notice")).toBeHidden();
    await expect(page).toHaveURL(url);
    expect(counts).toEqual({ pages: 1, originals: 1, retries: 1 });
  } finally {
    resume();
  }
});

test("an empty stylesheet recovers even when there is no error event", async ({
  page,
}) => {
  const { counts } = await stage(page, "empty");
  await page.goto(path);
  await expect.poll(() => canvas(page)).not.toBe("");
  await expect(page.locator("#startup-notice")).toBeHidden();
  expect(counts).toEqual({ pages: 1, originals: 1, retries: 1 });
});

test("a second stylesheet failure offers manual recovery and stops", async ({
  page,
}) => {
  const { counts } = await stage(page, "offline");
  await page.goto(path);
  const notice = page.locator("#startup-notice");
  await expect(notice).toBeVisible();
  await expect(notice.getByRole("link")).toHaveAttribute("target", "_blank");
  await expect(page.locator("#gen-text")).toBeAttached();
  expect(counts).toEqual({ pages: 1, originals: 1, retries: 1 });
});

test("a healthy page makes no style recovery requests", async ({ page }) => {
  const { counts } = await stage(page, "normal");
  await page.goto(path);
  await expect(page.locator("#startup-notice[data-ready]")).toBeAttached();
  await expect(page.locator("#startup-notice")).toBeHidden();
  expect(await canvas(page)).not.toBe("");
  expect(counts).toEqual({ pages: 1, originals: 1, retries: 0 });
});

const weightPath = "/en/tools/math/weight-converter";
for (const [mode, width] of [
  ["abort", 1366],
  ["empty", 320],
  ["offline", 320],
  ["normal", 1366],
] as const) {
  test(`unit converter restores its tool stylesheet · ${mode} · ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 840 });
    const { counts, resume } = await stage(
      page,
      mode,
      weightPath,
      ".unit-pairs"
    );
    const notice = page.locator("#startup-notice");
    const amount = page.locator("#unit-amount");
    const preset = page.locator(".unit-pairs button[aria-pressed]").first();
    try {
      await page.goto(weightPath, { waitUntil: "domcontentloaded" });
      await expect(page.locator("#startup-notice[data-ready]")).toBeAttached();
      if (mode !== "normal") await expect.poll(() => counts.retries).toBe(1);
      await amount.fill("71.25");
      if (mode === "abort") {
        await expect(preset).not.toHaveCSS("display", "flex");
        resume();
      }
      if (mode === "offline") {
        await expect(notice.getByRole("link")).toBeVisible();
      } else {
        await expect(preset).toHaveCSS("display", "flex");
        const rect = await preset.boundingBox();
        expect(rect?.width).toBeGreaterThanOrEqual(24);
        expect(rect?.height).toBeGreaterThanOrEqual(24);
        await expect(notice).toBeHidden();
      }
      await expect(amount).toHaveValue("71.25");
      await expect(amount).toBeFocused();
      expect(counts).toEqual({
        pages: 1,
        originals: 1,
        retries: mode === "normal" ? 0 : 1,
      });
    } finally {
      resume();
    }
  });
}
