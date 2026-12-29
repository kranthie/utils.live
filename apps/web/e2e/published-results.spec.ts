import { expect, test, type Locator, type Page } from "./browser-test";
import { enableTextClipboard } from "./clipboard";

function panel(page: Page): Locator {
  return page.locator("main [role=tabpanel]").filter({
    has: page.getByRole("button", { name: "Load Example", exact: true }),
  });
}

for (const [tool, expression] of [
  ["json/json-schema-validator-tool", '"valid": true'],
  ["code/code-to-image", "</div>"],
  ["regex/ip-regex", "IP Regex (ipv4)"],
  ["datetime/date-range-generator", "2025-03-12"],
] as const) {
  test(
    tool + " reproduces the documented output on the clipboard",
    async ({ page, context }) => {
      await enableTextClipboard(context);
      await page.goto("/en/tools/" + tool);
      const example = panel(page);
      const result = example
        .locator(".code-snippet")
        .filter({ hasText: expression })
        .last();
      await expect(result.locator("pre")).toBeVisible();
      const text = await result.locator("pre").textContent();
      expect(text?.length).toBeGreaterThan(12);
      await result.getByRole("button", { name: /copy/i }).click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(text);
      await page.evaluate(() => navigator.clipboard.writeText(""));
      await example.getByRole("button", { name: "Load Example" }).click();
      await expect(
        page.locator(".output-status-success").first()
      ).toBeVisible();
      await page.locator(".editor-copy-output").first().click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(text);
    }
  );
}

test("distinguish a representative value from an excerpt or a description on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const [id, label, copy] of [
    ["text/fake-name", "Sample output · values vary", true],
    ["legal/privacy-policy-generator", "Output excerpt", false],
    ["crypto/password-generator", "Result description", false],
  ] as const) {
    await page.goto("/en/tools/" + id);
    const card = panel(page).locator(".code-snippet").nth(1);
    await expect(card).toContainText(label);
    await expect(card.getByRole("button", { name: /copy/i })).toHaveCount(
      Number(copy)
    );
    if (copy) {
      const values = JSON.parse(
        (await card.locator("code").textContent())!
      ) as { names: unknown[] };
      expect(values.names).toHaveLength(2);
    }
    if (label === "Result description")
      await expect(card.locator("pre")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
  }
});
