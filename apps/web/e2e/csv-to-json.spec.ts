import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("CSV to JSON downloads typed values without changing identifiers or dates", async ({
  page,
}) => {
  await page.goto("/en/tools/csv/to-json");
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText(
    "zip,id,quantity,active,created\n02108,9007199254740993,5,true,2026-03-01T14:00:00-05:00"
  );
  await expect(page.locator(".output-status-success")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  const path = await download.path();
  if (!path) throw new Error("Missing JSON download");
  expect(JSON.parse(await readFile(path, "utf8"))).toEqual([
    {
      zip: "02108",
      id: "9007199254740993",
      quantity: 5,
      active: true,
      created: "2026-03-01T14:00:00-05:00",
    },
  ]);
});
