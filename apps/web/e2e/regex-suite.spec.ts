import { inputEditor } from "./input-editor";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("regex suite checks captures in its worker and reopens saved and exported cases", async ({
  page,
}) => {
  // Use the production worker policy when the local static test server has no headers.
  await page.route("**/en/tools/regex/regex-tester", async (route) => {
    const response = await route.fetch();
    const headers = response.headers();
    await route.fulfill({
      response,
      headers: {
        ...headers,
        "content-security-policy":
          headers["content-security-policy"] ?? "worker-src 'self'",
      },
    });
  });
  await page.goto("/en/tools/regex/regex-tester");
  await expect(inputEditor(page)).toBeVisible();
  await page
    .getByRole("textbox", { name: /^Pattern\*?$/ })
    .fill("([A-Z]+)(?:-(\\d+))?");
  await page.getByRole("tab", { name: "Test suite" }).click();
  const suite = page.getByRole("region", { name: "Test suite" });
  const pattern = suite.getByLabel("Suite pattern");
  await expect(pattern).toHaveValue("([A-Z]+)(?:-(\\d+))?");
  const first = suite.getByRole("group", { name: "Case 1", exact: true });
  await first.getByLabel("Test input").fill("ID-07 X");
  await first
    .getByLabel("Expected captures", { exact: false })
    .fill('["ID","07"]');
  await suite.getByRole("button", { name: "Add case" }).click();
  const second = suite.getByRole("group", { name: "Case 2", exact: true });
  await second.getByLabel("Test input").fill("none");
  await second.getByLabel("Expect a match").uncheck();
  await suite.getByRole("button", { name: "Run cases" }).click();
  await expect(suite.getByRole("status")).toHaveText("2 of 2 passed.");
  await expect(first.getByText('["ID","07"]', { exact: true })).toBeVisible();
  await expect(second.getByText("No match", { exact: true })).toBeVisible();
  await first
    .getByLabel("Expected captures", { exact: false })
    .fill('["ID",null]');
  await suite.getByRole("button", { name: "Run cases" }).click();
  await expect(suite.getByRole("status")).toHaveText("1 of 2 passed.");
  await first.getByLabel("Test input").fill("ID");
  expect(
    await page.evaluate(() => localStorage.getItem("utils-live:regex-suite:v1"))
  ).toBeNull();
  await suite.getByRole("button", { name: "Save on this device" }).click();
  const downloaded = page.waitForEvent("download");
  await suite.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe("regex-suite.json");
  const path = await download.path();
  if (!path) throw new Error("Missing suite export");
  const file = await readFile(path);
  expect(JSON.parse(file.toString("utf8"))).toEqual({
    version: 1,
    engine: "javascript",
    pattern: "([A-Z]+)(?:-(\\d+))?",
    flags: "g",
    cases: [
      { input: "ID", match: true, captures: ["ID", null] },
      { input: "none", match: false },
    ],
  });
  await page.reload();
  await page.getByRole("tab", { name: "Test suite" }).click();
  await suite.getByRole("button", { name: "Open saved suite" }).click();
  await expect(first.getByLabel("Test input")).toHaveValue("ID");
  await suite.getByRole("button", { name: "Delete saved suite" }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("utils-live:regex-suite:v1"))
  ).toBeNull();
  await pattern.fill("other");
  const input = suite.locator("input[type=file]");
  await input.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":2}'),
  });
  await expect(suite.getByRole("status")).toContainText("Choose a valid");
  await expect(pattern).toHaveValue("other");
  await input.setInputFiles({
    name: "cases.json",
    mimeType: "application/json",
    buffer: file,
  });
  await expect(pattern).toHaveValue("([A-Z]+)(?:-(\\d+))?");
  await suite.getByRole("button", { name: "Run cases" }).click();
  await expect(suite.getByRole("status")).toHaveText("2 of 2 passed.");
});

test("older suite imports cannot replace edits made while a file is being read", async ({
  page,
}) => {
  await page.addInitScript(() => {
    File.prototype.text = async function (): Promise<string> {
      if (this.name === "slow.json") {
        document.documentElement.dataset.readingSuite = "true";
        await new Promise<void>((resolve) =>
          window.addEventListener("finish-suite-file", () => resolve(), {
            once: true,
          })
        );
      }
      return Blob.prototype.text.call(this);
    };
  });
  await page.goto("/en/tools/regex/regex-tester");
  await page.getByRole("tab", { name: "Test suite" }).click();
  const suite = page.getByRole("region", { name: "Test suite" });
  await suite.locator("input[type=file]").setInputFiles({
    name: "slow.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        engine: "javascript",
        pattern: "older pattern",
        flags: "",
        cases: [{ input: "", match: true }],
      })
    ),
  });
  await expect(page.locator("html")).toHaveAttribute(
    "data-reading-suite",
    "true"
  );
  await suite.getByLabel("Suite pattern").fill("current pattern");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("finish-suite-file"))
  );
  await suite.getByRole("button", { name: "Run cases" }).click();
  await expect(suite.getByRole("status")).toHaveText("0 of 1 passed.");
  await expect(suite.getByLabel("Suite pattern")).toHaveValue(
    "current pattern"
  );
});
