import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { searchShortcut } from "./browser-test";
import { inputEditor } from "./input-editor";

async function download(page: Page): Promise<string> {
  const saving = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const path = await (await saving).path();
  if (!path) throw new Error("Missing download");
  return readFile(path, "utf8");
}

const expected = process.env.EXPECTED_RELEASE;
if (expected) {
  test("the deployed build corresponds to the specified commit", async ({
    page,
  }) => {
    const response = await page.goto("/release.json");
    if (!response) throw new Error("Missing release response");
    expect(response.request().redirectedFrom()).toBeNull();
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({
      id: createHash("sha256").update(expected).digest("hex"),
    });
  });
}

// This file runs against the static export, Cloudflare previews and production.
// Use synthetic data, suppress analytics and never call an external API.
test.beforeEach(async ({ page }) => {
  // Keep the browser's normal HTTP cache and resource loading. Request
  // interception disables the cache for the entire page, including search.
  await page.addInitScript(() => {
    navigator.sendBeacon = () => true;
  });
});

test("the homepage hydrates and opens a tool from its search index", async ({
  page,
}) => {
  const response = await page.goto("/en");
  expect(response?.status()).toBe(200);
  if (expected) {
    // A release marker can propagate before the actual HTML on a Pages edge.
    await expect(page.locator("html")).toHaveAttribute(
      "data-page-build",
      createHash("sha256").update(expected).digest("hex")
    );
  }
  const search = page.getByRole("searchbox", {
    name: "Search developer tools",
  });
  const catalog = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/en/search-index.json",
    { timeout: 15000 }
  );
  await search.fill("extract a field from JSON");
  const responseIndex = await catalog;
  if (responseIndex.status() === 403 && process.env.PLAYWRIGHT_BASE_URL) {
    console.warn(
      "::warning::Search index returned HTTP 403. Checking the bundled catalog and navigation."
    );
  } else {
    expect(responseIndex.status(), "Search catalog").toBe(200);
  }
  await expect(
    page.locator("#home-tool-results a[data-home-tool]").first()
  ).toHaveAttribute("href", "/en/tools/json/path-query", { timeout: 10000 });
  await search.press("Enter");
  await expect(page).toHaveURL(/\/en\/tools\/json\/path-query$/, {
    timeout: 15000,
  });
  await expect(inputEditor(page).locator(".view-lines")).toBeVisible();
});

test("a mobile CSV conversion preserves ZIP codes in the actual download", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en/tools/csv/to-json");
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText("zip,qty,active\n02108,5,true");
  const content = await download(page);
  expect(JSON.parse(content)).toEqual([{ zip: "02108", qty: 5, active: true }]);
});

test("both JSON editors execute in the deployed browser bundle", async ({
  page,
}) => {
  await page.goto("/en/tools/json/diff");
  for (const side of ["original", "modified"]) {
    await page
      .locator(`#dual-panel-${side} .monaco-editor .view-lines`)
      .click();
    await page.keyboard.insertText(
      side === "original"
        ? '{"id":9007199254740992}'
        : '{"id":9007199254740993}'
    );
  }
  await expect(page.getByRole("region", { name: "Diff viewer" })).toContainText(
    "9007199254740993"
  );
  const report = await download(page);
  expect(report).toMatch(/"oldValue":\s*9007199254740992\b/);
  expect(report).toMatch(/"newValue":\s*9007199254740993\b/);
});

test("a blocked catalog still supports task search on the homepage and in the palette", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("**/api/search-outcome/**", (route) =>
    route.fulfill({ status: 204 })
  );
  await page.route("**/en/search-index.json", async (route) => {
    attempts++;
    await route.fulfill({
      status: 403,
      contentType: "text/html",
      body: "Forbidden",
    });
  });
  await page.goto("/en");
  const input = page.getByRole("searchbox", { name: "Search developer tools" });
  await input.fill("ecmascript");
  const first = page.locator("#home-tool-results a[data-home-tool]").first();
  // This term is a registry keyword, absent from the English name and slug.
  await expect(first).toHaveAttribute(
    "href",
    "/en/tools/validation/javascript-validator"
  );
  await input.fill("extract a field from JSON");
  await expect(first).toHaveAttribute("href", "/en/tools/json/path-query");
  await input.press(await searchShortcut(page));
  const dialog = page.getByRole("dialog", { name: "Search tools" });
  await dialog.getByRole("combobox").fill("next cron run");
  await expect(dialog.getByRole("option").first()).toContainText(
    "Cron Next Runs"
  );
  await page.keyboard.press("Escape");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/en\/tools\/json\/path-query$/);
  expect(attempts).toBe(1);
});
