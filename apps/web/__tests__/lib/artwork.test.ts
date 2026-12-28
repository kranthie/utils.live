import { expect, it } from "vitest";
import { executeTool, getAllTools, getToolById } from "@utils-live/tools";
import { Resvg, type RenderedImage } from "@resvg/resvg-js";
import jsQR from "jsqr";
import { resultFormat } from "@/lib/tools/result-format";
import { getTool } from "@/lib/tools/get-tool";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { artworkTools, liveDrawings } from "@/lib/tools/artwork";
import { rasterSizes } from "@/lib/tools/svg-raster";

async function render(
  id: string,
  input: Record<string, unknown>
): Promise<RenderedImage> {
  const result = await executeTool(getToolById(id)!, input);
  if (!result.success) throw new Error(result.error.message);
  return new Resvg((result.data as { output: string }).output).render();
}

it("limits PNG actions to generated, standalone SVG previews and publishes their actual source", async () => {
  const eligible: string[] = [];
  for (const tool of getAllTools()) {
    const id = tool.meta.id;
    const [category, slug] = id.split("/");
    const page = getTool(category!, slug!)!;
    if (page.ui.outputRenderer !== "html" || page.ui.downloadFormat !== "svg")
      continue;
    eligible.push(id);
    expect(page.examples.length, id).toBeGreaterThan(0);
    for (const example of page.examples) {
      const input =
        typeof example.input === "string"
          ? { input: example.input }
          : example.input;
      const result = await executeTool(tool, input, example.options);
      if (!result.success) throw new Error(result.error.message);
      const { output } = presentStandardResult(
        result.data as Record<string, unknown>,
        id
      );
      expect(example.output, id).toBe(output);
      const format = resultFormat(id, input);
      if (format?.extension === "txt") {
        expect(example).toMatchObject({ resultLanguage: "plaintext" });
        expect(rasterSizes(output)).toEqual([]);
      } else expect(rasterSizes(output)[0]?.scale, id).toBe(1);
    }
  }
  expect(eligible.sort()).toEqual([...artworkTools].sort());
});

it.each(liveDrawings)("starts %s with a repeatable preview", async (id) => {
  const tool = getToolById(id)!;
  const first = await executeTool(tool, {});
  if (!first.success) throw new Error(first.error.message);
  const second = await executeTool(tool, {});
  if (!second.success) throw new Error(second.error.message);
  expect(second.data).toEqual(first.data);
});

it("uses the native dimensions and bounds the amount of raster memory", () => {
  expect(
    rasterSizes('<svg width="150px" height="125" viewBox="0 0 15 10">').at(-1)
  ).toEqual({ scale: 4, width: 600, height: 500 });
  expect(rasterSizes('<svg viewBox="0 0 1024 2048">')).toEqual([
    { scale: 1, width: 1024, height: 2048 },
    { scale: 2, width: 2048, height: 4096 },
  ]);
  expect(rasterSizes('<svg width="4096" height="4097">')).toEqual([]);
  expect(rasterSizes('<svg width="8193" height="1">')).toEqual([]);
  expect(rasterSizes('<svg width="-10" height="1">')).toEqual([]);
  expect(rasterSizes('<div><svg width="5" height="5"/></div>')).toEqual([]);
});

it.each(["L", "M", "Q", "H", "logo"])(
  "preserves the QR payload with %s",
  async (level) => {
    const text =
      "https://example.org/share?value=" + "code-".repeat(18) + "東京";
    const base = {
      text,
      size: 512,
      darkColor: "#122031",
      lightColor: "#fffbee",
    };
    const image =
      level === "logo"
        ? await render("diagram/qr-with-logo", { ...base, logoSize: 96 })
        : await render("diagram/qr-code-generator", {
            ...base,
            errorCorrection: level,
          });
    const read = jsQR(
      new Uint8ClampedArray(image.pixels),
      image.width,
      image.height
    );
    expect(read?.data).toBe(text);
  }
);

it("shows all ten wave layers and mirrors the filled shape when flipped", async () => {
  const options = { waves: 10, width: 240, height: 200, amplitude: 6 };
  const wave = await render("svg/svg-wave-generator", options);
  const flip = await render("svg/svg-wave-generator", {
    ...options,
    flip: true,
  });
  const column = (image: typeof wave): number[] => {
    const bytes = image.pixels;
    return Array.from(
      { length: image.height },
      (_, y) => bytes[(y * image.width + 1) * 4 + 3]!
    );
  };
  const values = column(wave);
  const inverse = column(flip).reverse();
  for (let level = 0; level <= 10; level++)
    expect(
      values.some((v) => Math.abs(v - level * 25.5) <= 2),
      String(level)
    ).toBe(true);
  expect(
    Math.max(...values.map((v, i) => Math.abs(v - inverse[i]!)))
  ).toBeLessThan(10);
});
