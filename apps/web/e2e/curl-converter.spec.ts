import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("cURL request edits stay local and export the selected language on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const sent: string[] = [];
  await page.route("https://*.example.test/**", async (route) => {
    sent.push(route.request().url());
    await route.abort();
  });
  await page.goto("/en/tools/api/curl-converter");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText(
    "curl https://one.example.test -H 'X-Trace: a' -H 'X-Trace: b' -d name=Joe -d team=Blue"
  );
  const edit = page.getByRole("button", {
    name: /POST one\.example\.test .*Edit request/,
  });
  await edit.click();
  const method = page.getByRole("textbox", { name: "Method", exact: true });
  const url = page.getByRole("textbox", { name: "Request URL" });
  const headers = page.getByRole("textbox", {
    name: /Headers \(one per line\)/,
  });
  const body = page.getByRole("textbox", { name: "Request body" });
  const apply = page.getByRole("button", { name: "Apply to cURL" });
  await expect(headers).toHaveValue(/^X-Trace: a\nX-Trace: b\nContent-Type:/);
  await expect(body).toHaveValue("name=Joe&team=Blue");
  await method.fill("PATCH");
  await url.fill("https://two.example.test/changes");
  await headers.fill("invalid line");
  await apply.click();
  await expect(
    page.getByText(/Enter each header on its own line/)
  ).toBeVisible();
  await expect(editor.locator(".view-lines")).toContainText("one.example.test");
  await headers.fill("Content-Type: application/json\nX-Custom: user's header");
  const data = `{"name":"O'Neil","id":9007199254740993,"valid":true}`;
  await body.fill(data);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await apply.click();
  const updated = page.getByRole("button", {
    name: /PATCH two\.example\.test .*Edit request/,
  });
  await updated.click();
  await expect(body).toHaveValue(data);
  await expect(url).toHaveValue("https://two.example.test/changes");
  await body.fill("discarded");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  const target = page.getByRole("combobox", { name: /^Target/ });
  if (!(await target.isVisible())) {
    await page.getByRole("button", { name: /Tool Options|^Options/i }).click();
  }
  await target.click();
  await page.getByRole("option", { name: "python-requests" }).click();
  const output = page.getByRole("region", { name: "Converted", exact: true });
  await expect(output.locator(".view-lines")).toContainText("requests.patch");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/\.py$/);
  const path = await file.path();
  if (!path) throw new Error("Missing Python download");
  const text = await readFile(path, "utf8");
  expect(text).toContain("https://two.example.test/changes");
  expect(text).toContain("user's header");
  expect(text).toContain(JSON.stringify(data));
  expect(text).not.toContain("discarded");
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
  ).not.toContain("two.example.test");
  expect(sent).toEqual([]);
});

test("the cURL editor can recover an unsupported Fetch body and clears on invalid input", async ({
  page,
}) => {
  await page.goto("/en/tools/api/curl-converter");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText("curl -XGET -d a=1 https://one.example.test");
  await expect(
    page.getByText(/does not support a GET body/).first()
  ).toBeVisible();
  await page.getByRole("button", { name: /Edit request/ }).click();
  await page.getByRole("checkbox", { name: "Include request body" }).uncheck();
  await page.getByRole("button", { name: "Apply to cURL" }).click();
  const download = page.getByRole("button", { name: "Download", exact: true });
  await expect(download).toBeVisible();
  await page.getByRole("button", { name: "Clear input", exact: true }).click();
  await expect(download).toBeHidden();
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText(
    "curl https://example.test --data-binary @file"
  );
  await expect(
    page.getByText(/File references are unsupported/).first()
  ).toBeVisible();
  await expect(download).toBeHidden();
  await expect(page.getByRole("button", { name: /Edit request/ })).toHaveCount(
    0
  );
});
