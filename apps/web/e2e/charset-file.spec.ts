import { expect, test } from "./browser-test";
import { readFile } from "node:fs/promises";

test("compares original bytes and exports the selected full UTF-8 text", async ({
  page,
}) => {
  await page.goto("/en/tools/encoding/charset-detector");
  await page.getByRole("tab", { name: "Original file" }).click();
  await page.getByLabel("Original text file").setInputFiles({
    name: "example.txt",
    mimeType: "text/plain",
    buffer: Buffer.concat([
      Buffer.from([0x63, 0x61, 0x66, 0xe9]),
      Buffer.alloc(1500, 0x61),
    ]),
  });
  await expect(
    page.getByRole("tabpanel", { name: "Original file" }).getByRole("status")
  ).toContainText("invalid UTF-8");
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  await page.getByRole("radio", { name: /Windows-1252/ }).check();
  const nextDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await nextDownload;
  expect(download.suggestedFilename()).toBe("example.txt.utf8.txt");
  const path = await download.path();
  if (!path) throw new Error("Missing UTF-8 download");
  expect(await readFile(path)).toEqual(Buffer.from("café" + "a".repeat(1500)));
  await page.getByRole("tab", { name: "Pasted text" }).click();
  await expect(
    page.getByText(/Pasted text shows character compatibility/)
  ).toBeVisible();
});

test("the text mode reports how many invisible marks it removed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/en/tools/encoding/bom-remover");
  await page.locator("#panel-input .view-lines").click();
  await page.keyboard.insertText("A\uFEFFB\uFFFEC");
  await expect(page.locator("#panel-output")).toContainText("2 removed");
  await expect(page.locator("#panel-output .view-lines")).toContainText("ABC");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await page.getByRole("button", { name: "Clear input" }).click();
  await page.locator("#panel-input .view-lines").click();
  await page.keyboard.insertText("abc");
  await expect(page.locator("#panel-output")).toContainText("No marks");
});

test("remove exactly one leading mark and keep the original payload, encoding and line endings", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/en/tools/encoding/bom-remover");
  await page.getByRole("tab", { name: "Original file" }).click();
  const choose = page.getByLabel("Original text file");
  const download = page.getByRole("button", { name: "Download without BOM" });
  const status = page
    .getByRole("tabpanel", { name: "Original file" })
    .getByRole("status");
  for (const [mark, rest, encoding] of [
    ["efbbbf", "41efbbbf420d0a", "UTF-8"],
    ["fffe", "4100bb030d000a00", "UTF-16LE"],
    ["feff", "004103bb000d000a", "UTF-16BE"],
    ["0000feff", "00000041000003bb", "UTF-32BE"],
    ["fffe", "4110ff", "UTF-16LE"],
    ["efbbbf", "", "UTF-8"],
  ] as const) {
    await choose.setInputFiles({
      name: "report.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(mark + rest, "hex"),
    });
    await expect(status).toContainText(encoding);
    await expect(download).toBeVisible();
    const saving = page.waitForEvent("download");
    await download.click();
    const file = await saving;
    expect(file.suggestedFilename()).toBe("report.no-bom.csv");
    expect(await readFile(await file.path())).toEqual(Buffer.from(rest, "hex"));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
  }
  for (const hex of ["4182420d0a", "41efbbbf", "efbb", ""]) {
    await choose.setInputFiles({
      name: "unchanged.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(hex, "hex"),
    });
    await expect(status).toContainText("No leading byte-order mark");
    await expect(download).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByText("unchanged.txt")).toHaveCount(0);
});

test("choose between a UTF-32LE mark and UTF-16LE with a leading NUL on either file inspector", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const original = Buffer.from("fffe000041000000", "hex");
  for (const tool of ["charset-detector", "bom-remover"]) {
    await page.goto("/en/tools/encoding/" + tool);
    await page.getByRole("tab", { name: "Original file" }).click();
    await page.getByLabel("Original text file").setInputFiles({
      name: "sample.txt",
      mimeType: "text/plain",
      buffer: original,
    });
    const download = page.getByRole("button", { name: "Download without BOM" });
    await expect(
      page.getByRole("tabpanel", { name: "Original file" }).getByRole("status")
    ).toContainText("two possible meanings");
    await expect(download).toHaveCount(0);
    for (const length of [4, 2]) {
      await page
        .getByRole("radio", { name: new RegExp("UTF-" + length * 8 + "LE ·") })
        .check();
      const downloading = page.waitForEvent("download");
      await download.click();
      expect(await readFile(await (await downloading).path())).toEqual(
        original.subarray(length)
      );
    }
    await page.getByRole("tab", { name: "Pasted text" }).click();
    await expect(download).toBeHidden();
    await page.getByRole("tab", { name: "Original file" }).click();
    await expect(download).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(390);
  }
});

test("a late read never replaces a new choice or revives a cleared file", async ({
  page,
}) => {
  await page.goto("/en/tools/encoding/bom-remover");
  await page.getByRole("tab", { name: "Original file" }).click();
  await page.evaluate(() => {
    File.prototype.arrayBuffer = async function () {
      if (this.name === "old.txt")
        await new Promise<void>((resolve) =>
          window.addEventListener("resume-read", () => resolve(), {
            once: true,
          })
        );
      return this.slice().arrayBuffer();
    };
  });
  const choose = page.getByLabel("Original text file");
  for (const clear of [true, false]) {
    await choose.setInputFiles({
      name: "old.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("efbbbf77", "hex"),
    });
    await expect(
      page.getByRole("tabpanel", { name: "Original file" }).getByRole("status")
    ).toContainText("Reading");
    if (clear)
      await page.getByRole("button", { name: "Clear", exact: true }).click();
    else
      await choose.setInputFiles({
        name: "new.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("no mark"),
      });
    await page.evaluate(() => window.dispatchEvent(new Event("resume-read")));
    if (clear)
      await expect(
        page
          .getByRole("tabpanel", { name: "Original file" })
          .getByRole("status")
      ).toHaveCount(0);
    else
      await expect(
        page
          .getByRole("tabpanel", { name: "Original file" })
          .getByRole("status")
      ).toContainText("No leading byte-order mark");
    await expect(
      page.getByRole("button", { name: "Download without BOM" })
    ).toHaveCount(0);
  }
});
