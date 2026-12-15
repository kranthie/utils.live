import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 844 } });

test("tool pages with long related descriptions fit the mobile viewport", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  await expect(
    page.getByRole("tablist", { name: "Editor panels" })
  ).toBeVisible();
  const related = page.getByRole("heading", { name: "Related Tools" });
  await related.scrollIntoViewIfNeeded();
  await expect(related).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360
  );
});

test("mobile tool workspace keeps the editor visible and options keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  const options = page.getByRole("button", { name: /^Options/ });
  await expect(options).toHaveAttribute("aria-expanded", "false");
  await expect(
    page
      .getByText(
        "Prettify and format JSON with configurable indentation. Supports 0-8 space indent and optional key sorting."
      )
      .first()
  ).toBeVisible();
  const editor = page.locator("#panel-input .monaco-editor");
  await expect(editor).toBeVisible();
  await expect(editor).toBeInViewport({ ratio: 0.6 });
  await options.click();
  const indent = page.getByRole("slider", { name: /Indent/ });
  await expect(indent).toHaveAccessibleDescription(
    "Number of spaces for indentation"
  );
  await indent.press("ArrowRight");
  await expect(indent).toHaveAttribute("aria-valuenow", "3");
  await options.click();
  await expect(options).toContainText("Modified");
  await options.click();
  await page.getByRole("button", { name: "Reset options to defaults" }).click();
  await expect(indent).toHaveAttribute("aria-valuenow", "2");
  await expect(options).not.toContainText("Modified");
});

test("mobile tool workspace keeps pattern fields and long example tabs accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/en/tools/regex/regex-tester");
  await expect(page.getByRole("textbox", { name: /^Pattern/ })).toBeVisible();
  await expect(page.locator("#panel-input .monaco-editor")).toBeVisible();
  const example = page.getByRole("tab", {
    name: /Test email extraction pattern/,
  });
  await example.click();
  await expect(example).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("mobile tool workspace has one Generate button and announces where to find output", async ({
  page,
}) => {
  await page.goto("/en/tools/identifiers/ksuid-generator");
  const generate = page.getByRole("button", { name: /^Generate/ });
  await expect(generate).toBeEnabled();
  await generate.click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Result ready. Open Output to view it." })
  ).toBeVisible();
  await page.getByRole("tab", { name: "Output", exact: true }).click();
  await expect(page.locator(".output-status-success")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toBeVisible();
});
