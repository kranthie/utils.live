import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("Find & Replace edits fields live, keeps raw drafts and accepts an empty replacement", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const paste = async (text: string): Promise<void> => {
    await page.evaluate((value) => navigator.clipboard.writeText(value), text);
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("ControlOrMeta+v");
  };
  await page.goto("/en/tools/text/find-replace");
  await page.getByRole("textbox", { name: /^Input/ }).fill("_fox _fox");
  await page.getByRole("textbox", { name: /^Find/ }).fill("_");
  const output = page.locator(".editor-wrapper").last().locator(".view-lines");
  await expect(output).toContainText("fox fox");
  await page.getByRole("textbox", { name: /^Replace/ }).fill("red ");
  await expect(output).toContainText("red fox red fox");
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  const lines = inputEditor(page).locator(".view-lines");
  await expect(lines).toContainText("red");
  await lines.click();
  await paste('{"input":"draft"');
  await expect(lines).toContainText("draft");
  const fields = page.getByRole("button", { name: "Fields", exact: true });
  await fields.click();
  await expect(
    page.getByText("Enter a JSON object to edit the fields.")
  ).toBeVisible();
  await expect(lines).toContainText("draft");
  await lines.click();
  await paste('{"input":"red green","find":"red","replace":"blue"}');
  await expect(lines).toContainText("blue");
  await fields.click();
  await expect(page.locator("#field-replace")).toHaveValue("blue");
  await expect(output).toContainText("blue green");
  await page.getByRole("button", { name: "Clear input", exact: true }).click();
  await expect(page.locator("#field-input")).toHaveValue("");
  await expect(page.locator(".output-status-success")).toHaveCount(0);
});

test("editable numeric rows and JSON bulk edits keep chart data typed and protect the original on error", async ({
  page,
}) => {
  await page.goto("/en/tools/diagram/bar-chart-generator");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const status = page.locator(".output-status-success");
  await expect(status).toBeVisible();
  const first = page.getByRole("spinbutton", { name: "Data 1", exact: true });
  await first.fill("31.5");
  await expect(status).toHaveCount(0);
  await page.getByRole("button", { name: "Edit Data as JSON" }).click();
  const dialog = page.getByRole("dialog");
  const area = dialog.getByRole("textbox");
  await expect(area).toHaveValue(/31.5/);
  await area.fill("{}");
  await dialog.getByRole("button", { name: "Apply" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(first).toHaveValue("31.5");
  await page.getByRole("button", { name: "Add Data", exact: true }).click();
  await page.getByRole("button", { name: "Remove Data 5" }).click();
  await page.getByRole("button", { name: /^Generate/ }).click();
  await expect(status).toBeVisible();
  await page
    .getByRole("button", { name: "Reset to defaults", exact: true })
    .first()
    .click();
  await expect(first).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(first).toHaveValue("31.5");
});

test("the number box and slider both support fractional values", async ({
  page,
}) => {
  await page.goto("/en/tools/math/bmi-calculator");
  const height = page.getByRole("spinbutton", { name: "Height" });
  await expect(height).toBeEnabled();
  await height.fill("1.82");
  const handle = page.getByRole("slider", { name: "Height" });
  await expect(handle).toHaveAttribute("aria-valuenow", "1.82");
  await handle.press("ArrowRight");
  await expect(height).toHaveValue("1.83");
  await height.clear();
  await expect(height).toHaveValue("");
});

test("on a narrow phone a secret is masked, kept out of storage and paired with the live QR result", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/en/tools/diagram/wifi-qr-code");
  await page.getByLabel(/^SSID/).fill("TestNetwork");
  const password = page.locator("#field-password");
  await expect(password).toHaveAttribute("type", "password");
  await password.fill("synthetic-qr-password");
  await page.getByRole("button", { name: "Show Password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide Password" }).click();
  await expect(page.locator(".output-status-success")).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
  ).not.toContain("synthetic-qr-password");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  const input = await page.locator("#panel-input").boundingBox();
  const output = await page.locator("#panel-output").boundingBox();
  expect(output!.y).toBeGreaterThan(input!.y + input!.height);
});

test("SQL columns can be added and edited without typing JSON", async ({
  page,
}) => {
  await page.goto("/en/tools/sql/select-builder");
  await page.locator("#field-table").fill("projects");
  await page.getByRole("button", { name: "Add Columns" }).click();
  await page
    .getByRole("textbox", { name: "Columns 1", exact: true })
    .fill("project_name");
  await expect(page.locator(".output-status-success")).toBeVisible();
  await expect(
    page.locator(".editor-wrapper").last().locator(".view-lines")
  ).toContainText("project_name");
});
