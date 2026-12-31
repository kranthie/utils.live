import { expect, test } from "./browser-test";
import { inputEditor, uploadText } from "./input-editor";

test("converted CSV keeps explicit types through the JSON tree and path query", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 812 });
  await page.goto("/en/tools/csv/to-json");
  await expect(inputEditor(page)).toBeVisible();
  await uploadText(page.locator("#panel-input"), "zip,sku\n02108,456");
  await expect(inputEditor(page).locator(".view-line")).toHaveText([
    "zip,sku",
    "02108,456",
  ]);
  await page
    .getByRole("combobox", { name: "Type for sku" })
    .selectOption("text");
  await page.getByRole("button", { name: "Explore this JSON" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json\/tree-viewer$/);
  await expect(
    page.getByRole("tree", { name: "JSON structure" })
  ).toContainText("02108");
  await page.getByRole("button", { name: "Query this JSON" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json\/path-query$/);
  await page
    .getByRole("textbox", { name: "Query path", exact: true })
    .fill("$[0].sku");
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    '"456"'
  );
  await page.reload();
  await expect(inputEditor(page).locator(".view-lines")).toBeVisible();
  await expect(inputEditor(page).locator(".view-lines")).not.toContainText(
    "02108"
  );
});

test("schema generator carries the sample and the generated rules into validation", async ({
  page,
}) => {
  await page.goto("/en/tools/json/json-schema-generator");
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText('{"orderId":"00125"}');
  await page
    .getByRole("button", { name: "Test this schema with my data" })
    .click();
  await expect(page).toHaveURL(
    /\/en\/tools\/json\/json-schema-validator-tool$/
  );
  await expect(page.locator("#dual-panel-original .view-lines")).toContainText(
    "00125"
  );
  await expect(page.locator("#dual-panel-modified .view-lines")).toContainText(
    "properties"
  );
  await expect(page.locator(".output-status-success")).toBeVisible();
});

test("payload sizes reflect UTF-8 bytes, offer raw JSON, and minify without rounding", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/en/tools/json/size-analyzer");
  const input = '{ "id": 9007199254740993, "label": "猫" }';
  const minified = '{"id":9007199254740993,"label":"猫"}';
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText(input);
  const sizes = page.getByRole("region", { name: "Sizes", exact: true });
  const bytes = (text: string): number => new TextEncoder().encode(text).length;
  await expect(sizes).toContainText(bytes(input) + " B");
  await expect(sizes).toContainText(bytes(minified) + " B");
  await expect(
    sizes.getByRole("listitem").filter({ hasText: "label" })
  ).toContainText("5 B");
  await expect(sizes.getByRole("listitem").first()).toContainText("16 B");
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "minifiedSize"
  );
  await page.getByRole("button", { name: "Sizes", exact: true }).click();
  await expect(sizes).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await page.getByRole("button", { name: "Minify this JSON" }).click();
  await expect(page).toHaveURL(/json\/minify$/);
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "9007199254740993"
  );
  await expect(page.locator("#panel-output .view-lines")).toContainText("猫");
});
