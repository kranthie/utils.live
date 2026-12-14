import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("OpenAPI validation locates an unresolved response and accepts the repaired contract", async ({
  page,
}) => {
  const contract = {
    openapi: "3.1.1",
    info: { title: "Inventory", version: "1" },
    paths: {
      "/stock": {
        get: { responses: { "200": { $ref: "#/components/responses/Stock" } } },
      },
    },
    components: {
      responses: { Stocked: { description: "Current inventory" } },
    },
  };
  const source = JSON.stringify(contract, null, 2);
  const refLine =
    source.split("\n").findIndex((line) => line.includes('"$ref"')) + 1;
  await page.goto("/en/tools/api/openapi-validator");
  await expect(inputEditor(page)).toBeVisible();
  const upload = page.locator("input[type=file]");
  await upload.setInputFiles({
    name: "inventory.json",
    mimeType: "application/json",
    buffer: Buffer.from(source),
  });
  const jump = page.getByRole("button", {
    name: new RegExp(`Go to line ${refLine}, column`),
  });
  await expect(jump).toBeVisible();
  await jump.focus();
  await page.keyboard.press("Enter");
  await expect
    .poll(() =>
      page.evaluate(() => !!document.activeElement?.closest(".monaco-editor"))
    )
    .toBe(true);
  const repaired = source.replace('"Stocked":', '"Stock":');
  await upload.setInputFiles({
    name: "repaired.json",
    mimeType: "application/json",
    buffer: Buffer.from(repaired),
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Valid input" }).first()
  ).toHaveText("Valid input");
  await expect(jump).toHaveCount(0);
});
