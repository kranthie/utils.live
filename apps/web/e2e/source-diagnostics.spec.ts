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
