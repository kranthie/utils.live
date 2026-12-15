import { inputEditor } from "./input-editor";
import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function enter(page: Page, value: string): Promise<void> {
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(value);
}

for (const route of ["json/validator", "validation/json-validator"]) {
  test(`${route} announces validity and retains the validator's original export`, async ({
    page,
  }) => {
    await page.goto("/en/tools/" + route);
    await enter(page, '{"ok":true}');
    await expect(
      page.getByRole("status").filter({ hasText: "Valid input" })
    ).toHaveText("Valid input");
    await expect(page.locator(".output-status-success")).toHaveText(
      "Valid input"
    );

    await enter(page, "invalid JSON fixture");
    await expect(page.locator(".output-status-error")).toHaveText(
      "Invalid input"
    );
    await expect(
      page.getByRole("status").filter({ hasText: /Invalid input\..+/ })
    ).toHaveCount(1);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download", exact: true }).click(),
    ]);
    const file = await download.path();
    if (!file) throw new Error("Missing validation report");
    const report = await readFile(file, "utf8");
    if (route === "json/validator") {
      expect(JSON.parse(report)).toMatchObject({ valid: false });
    } else {
      expect(report).toMatch(/^Invalid JSON:/);
    }
  });
}

test("mobile validation feedback remains visible while editing, and runtime errors have a distinct status", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 844 });
  await page.goto("/en/tools/validation/email-validator");
  await enter(page, "bad email fixture");
  const output = page.getByRole("region", { name: "Output", exact: true });
  const focused = (): Promise<boolean> =>
    inputEditor(page).evaluate((el) => el.contains(document.activeElement));
  await expect(output.locator(".output-status-error")).toHaveText(
    "Invalid input"
  );
  await expect(
    page.getByRole("status").filter({ hasText: /Invalid input/ })
  ).toHaveCount(1);
  expect(await focused()).toBe(true);

  await page.goto("/en/tools/json/formatter");
  await enter(page, "invalid JSON fixture");
  await expect(output.locator(".output-status-error")).toHaveText("Error");
  await expect(
    output.getByRole("status").filter({ hasText: /Execution failed/ })
  ).toHaveCount(1);
  await expect(output.getByRole("alert")).toHaveCount(0);
  expect(await focused()).toBe(true);
});
