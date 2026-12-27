import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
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
    request,
  }) => {
    const response = await request.get("/release.json", { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({
      id: createHash("sha256").update(expected).digest("hex"),
    });
  });
}

// This file runs against the static export on PRs and production on main.
// Use synthetic data, suppress analytics and never call an external API.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/analytics", (route) =>
    route.fulfill({ status: 204 })
  );
  await page.route("**/cdn-cgi/rum**", (route) =>
    route.fulfill({ status: 204 })
  );
});

test("the homepage hydrates and opens a tool from its search index", async ({
  page,
}) => {
  const response = await page.goto("/en");
  expect(response?.status()).toBe(200);
  const search = page.getByRole("searchbox", {
    name: "Search developer tools",
  });
  await search.fill("extract a field from JSON");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/en\/tools\/json\/path-query$/);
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
