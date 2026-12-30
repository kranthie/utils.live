import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { expect, test } from "./browser-test";

test.describe("published answers on a small screen", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });

  test("visitors can read worked examples, limits and sources in the exported HTML", async ({
    page,
  }) => {
    for (const [path, heading, detail] of [
      ["tools/math/prime-checker", "Why is 97 prime?", "7 × 7"],
      [
        "tools/encoding/charset-detector",
        "Why does café appear as cafÃ©?",
        "C3 A9",
      ],
      [
        "tools/crypto/sha256-hash",
        "Why does my terminal show a different checksum?",
        "line feed",
      ],
      [
        "blog/sha256-hash-generator-guide",
        "How to verify a downloaded file",
        "Get-FileHash",
      ],
    ] as const) {
      const location = "/en/" + path;
      const response = await page.goto(location);
      expect(response?.status()).toBe(200);
      expect(response?.request().redirectedFrom()).toBeNull();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        "https://utils.live" + location
      );
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      await expect(page.locator("main")).toContainText(detail);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(320);
    }
    await expect(
      page.getByRole("link", { name: /specification in NIST/ })
    ).toHaveAttribute(
      "href",
      "https://csrc.nist.gov/pubs/fips/180-4/upd1/final"
    );
    await expect(
      page.locator('meta[property="article:published_time"]')
    ).toHaveAttribute("content", "2026-03-30");
    await expect(
      page.locator('meta[property="article:modified_time"]')
    ).toHaveAttribute("content", "2026-12-30");
  });
});

test("the guide's newline example opens on demand and produces the published digest", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/en/blog/sha256-hash-generator-guide");
  const expected = createHash("sha256").update("hello\n").digest("hex");
  await expect(page.locator("article")).toContainText(expected);
  await page
    .getByRole("link", { name: "Load the final newline example" })
    .click();
  const panel = page.getByRole("tabpanel", { name: "Final newline" });
  await expect(panel).toBeVisible();
  await expect(page.locator("#panel-output")).not.toContainText(expected);
  await panel.getByRole("button", { name: "Load Example" }).click();
  await expect(page.locator(".output-status-success")).toBeVisible();
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect(await readFile(await (await saved).path(), "utf8")).toBe(expected);
});

test("byte samples use the real inspector, save UTF-8 and never replace a selected file", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/en/tools/encoding/charset-detector");
  await page.getByRole("tab", { name: "Original file" }).click();
  const panel = page.getByRole("tabpanel", { name: "Original file" });
  const choices = panel.getByRole("group", { name: /Try café/ });
  for (const [label, hex] of [
    ["UTF-8", "63 61 66 c3 a9"],
    ["Windows-1252", "63 61 66 e9"],
    ["UTF-16LE", "ff fe 63 00 61 00 66 00 e9 00"],
  ] as const) {
    const sample = choices.getByRole("button", { name: label, exact: true });
    await sample.press("Enter");
    await expect(sample).toHaveAttribute("aria-pressed", "true");
    await expect(panel).toContainText(hex);
    if (label === "UTF-8") await expect(panel).toContainText("cafÃ©");
    const download = panel.getByRole("button", {
      name: "Download",
      exact: true,
    });
    if (label !== "UTF-16LE") {
      await expect(download).toHaveCount(0);
      await panel.getByRole("radio", { name: new RegExp(label) }).check();
    }
    const saving = page.waitForEvent("download");
    await download.click();
    expect(await readFile(await (await saving).path())).toEqual(
      Buffer.from("café")
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
  }
  await panel.getByLabel("Original text file").setInputFiles({
    name: "my-file.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("a personal draft"),
  });
  await expect(panel).toContainText("my-file.txt");
  await expect(choices).toHaveCount(0);
  await panel.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(choices).toBeVisible();
});
