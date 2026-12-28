import { inputEditor } from "./input-editor";
import { expect, test } from "@playwright/test";

for (const fixture of [
  {
    route: "json/validator",
    source: '{\n  "repeat": 1,\n  "nested": {"repeat": 1 "fix": true}\n}',
    line: 3,
    column: 26,
    repair: ",",
  },
  {
    route: "csv/validator",
    source: 'id,note\n1,"first,\nsecond"\n2,duplicate,extra\n3,duplicate',
    line: 4,
    column: 13,
    repair: "Backspace",
  },
]) {
  test(`${fixture.route} returns keyboard focus to the original problem and revalidates the edit`, async ({
    page,
  }) => {
    if (fixture.route === "csv/validator")
      await page.setViewportSize({ width: 360, height: 844 });
    await page.goto("/en/tools/" + fixture.route);
    await expect(inputEditor(page)).toBeVisible();
    await page.locator("input[type=file]").setInputFiles({
      name: fixture.route === "csv/validator" ? "fixture.csv" : "fixture.json",
      mimeType:
        fixture.route === "csv/validator" ? "text/csv" : "application/json",
      buffer: Buffer.from(fixture.source),
    });
    const action = page.getByRole("button", {
      name: new RegExp(
        `Go to line ${fixture.line}, column ${fixture.column}\\b`
      ),
    });
    await expect(action).toBeVisible();
    await action.focus();
    await page.keyboard.press("Enter");
    await expect
      .poll(() =>
        page.evaluate(() => !!document.activeElement?.closest(".monaco-editor"))
      )
      .toBe(true);
    await page.keyboard.press(fixture.repair);
    await expect(action).toHaveCount(0);
    await expect(
      page.getByRole("status").filter({ hasText: "Valid input" }).first()
    ).toHaveText("Valid input");
  });
}

test("formatter errors expose one useful diagnostic and jump to the edit that fixes the file", async ({
  page,
  context,
  browserName,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/json/formatter");
  const source = '[\r\n  "🚀"  false\r\n]';
  await expect(inputEditor(page)).toBeVisible();
  await page.locator("#panel-input input[type=file]").setInputFiles({
    name: "fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(source),
  });
  const out = page.locator("#panel-output");
  const failure = out.getByRole("group", { name: "Error", exact: true });
  await expect(failure).toContainText("Invalid JSON");
  await expect(failure).toContainText("L2:9");
  await expect(
    out.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  const status = out
    .getByRole("status")
    .filter({ hasText: "Execution failed" });
  await expect(status).toHaveCount(1);
  expect((await status.textContent())?.match(/Execution failed/g)).toHaveLength(
    1
  );
  if (browserName === "chromium") {
    await failure.getByRole("button", { name: "Copy error" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toMatch(/^JSON_PARSE_ERROR · L2:9\nInvalid JSON/);
  }
  const jump = page.getByRole("button", { name: /Go to line 2, column 9\b/ });
  await jump.press("Enter");
  await expect
    .poll(() =>
      page.evaluate(() => !!document.activeElement?.closest(".monaco-editor"))
    )
    .toBe(true);
  await page.keyboard.press(",");
  await expect(out.locator(".output-status-success")).toBeVisible();
  await expect(jump).toHaveCount(0);
  await expect(failure).toHaveCount(0);
  await expect(out.locator(".view-lines")).toContainText("false");
  await expect(out.locator(".view-lines")).toContainText("🚀");
  await expect(
    out.getByRole("button", { name: "Download", exact: true })
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});
