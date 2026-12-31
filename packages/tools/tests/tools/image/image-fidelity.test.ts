import { afterEach, describe, expect, it, vi } from "vitest";
import {
  rawImageUrl,
  readImageData,
} from "../../../src/tools/image/image-data";
import { ensureDataUrl } from "../../../src/tools/image/canvas-utils";
import { executeTool } from "../../../src/core/executor";
import {
  aspectRatioCalculator,
  base64ToImage,
  colorPickerFromImage,
  dominantColors,
  duotone,
  imageCompressor,
  imageInfo,
  imageResizer,
  imageToBase64,
  imageToDataUrl,
  pngToJpg,
  thumbnailGenerator,
} from "../../../src/tools/image";
import {
  sampleJpeg,
  samplePng,
  samplePngBase64,
  sampleWebp,
} from "../../../src/tools/image/sample-images";

describe("image payloads", () => {
  it.each([
    "<!--" + "export ".repeat(1200) + "-->",
    "<?draft " + "x".repeat(8400) + "?>",
    " ".repeat(8190),
  ])(
    "matches a long SVG preamble in previews and exports %#",
    async (preamble) => {
      const base64 = btoa(
        preamble + '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'
      );
      const expected = "data:image/svg+xml;base64," + base64;
      expect(rawImageUrl(base64)).toBe(expected);
      expect(ensureDataUrl(base64)).toBe(expected);
      expect(readImageData(base64).dataUrl).toBe(expected);
      expect(await executeTool(base64ToImage, { input: base64 })).toMatchObject(
        { data: { output: expected } }
      );
      expect(
        await executeTool(imageToBase64, { input: expected })
      ).toMatchObject({ data: { output: base64 } });
    }
  );
  it.each(["le", "be"])(
    "keeps the original UTF-16%s SVG bytes and BOM",
    (order) => {
      const svg =
        '\uFEFF<?xml version="1.0" encoding="UTF-16"?><svg xmlns="http://www.w3.org/2000/svg"><text>雪</text></svg>';
      const bytes = new Uint8Array(svg.length * 2);
      const view = new DataView(bytes.buffer);
      for (let i = 0; i < svg.length; i++)
        view.setUint16(i * 2, svg.charCodeAt(i), order === "le");
      const base64 = btoa(String.fromCharCode(...bytes));
      const url = "data:image/svg+xml;base64," + base64;
      expect(readImageData(url)).toEqual({
        mimeType: "image/svg+xml",
        byteLength: bytes.length,
        dataUrl: url,
        base64,
      });
      expect(rawImageUrl(base64)).toBe(url);
    }
  );
  it("does not mistake SVG in a long comment for an image", () => {
    const base64 = btoa("<!--" + "x".repeat(9000) + "<svg/>--><document/>");
    expect(() => readImageData(base64)).toThrow(/unrecognized/i);
  });
  it.each([samplePng, sampleJpeg, sampleWebp])(
    "recognizes the bare payload and round-trips the original bytes %#",
    async (url) => {
      const base64 = url.split(",")[1]!;
      const wrapped = base64.slice(0, 20) + "\r\n" + base64.slice(20);
      for (const tool of [imageToDataUrl, base64ToImage]) {
        expect(await executeTool(tool, { input: wrapped })).toMatchObject({
          success: true,
          data: { output: url },
        });
      }
      expect(
        await executeTool(imageToBase64, {
          input: url.replace(base64, wrapped),
        })
      ).toMatchObject({
        success: true,
        data: { output: base64 },
      });
    }
  );

  it("converts a UTF-8 SVG data URI without losing reserved characters", async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg"><text>50%  café</text></svg>';
    const input = "data:image/svg+xml," + encodeURIComponent(svg);
    const base64 = btoa(String.fromCharCode(...new TextEncoder().encode(svg)));
    expect(await executeTool(imageToBase64, { input })).toMatchObject({
      success: true,
      data: { output: base64 },
    });
    expect(await executeTool(imageToDataUrl, { input: base64 })).toMatchObject({
      success: true,
      data: { output: "data:image/svg+xml;base64," + base64 },
    });
  });

  it("recognizes a charset and optional XML prologue", async () => {
    const base64 = btoa('<?xml version="1.0"?>\n<!-- exported -->\n<svg/>');
    const input = "data:image/svg+xml;charset=UTF-8;base64," + base64;
    expect(await executeTool(base64ToImage, { input })).toMatchObject({
      success: true,
      data: { output: input },
    });
  });

  it.each([
    "AAAA",
    "iVBORw0KGgo=",
    "/9j/",
    "AAAAAA==AAAA",
    "A",
    "iVBORw0KGgo===",
    "data:image/png;base64,",
    "data:image/png;base64," + samplePngBase64 + "x",
    "data:text/plain;base64," + samplePngBase64,
    "data:image/jpeg;base64," + samplePngBase64,
    "data:image/svg+xml,%3Csvg%XY",
  ])(
    "rejects non-images, malformed payloads and incorrect MIME labels %#",
    async (input) => {
      for (const tool of [
        base64ToImage,
        imageToBase64,
        imageToDataUrl,
        imageInfo,
      ]) {
        expect((await executeTool(tool, { input })).success, tool.meta.id).toBe(
          false
        );
      }
    }
  );
});

// Exercise the draw calls even on Node, which otherwise bypasses Canvas.
// Supplying the RGBA readback lets the real sampling algorithms run as well.
function canvasFixture(
  width: number,
  height: number,
  data = new Uint8ClampedArray()
): {
  image: { width: number; height: number };
  canvas: { width: number; height: number };
  context: {
    drawImage: ReturnType<typeof vi.fn>;
    fillRect: ReturnType<typeof vi.fn>;
    fillStyle: string;
  };
} {
  const image = { width, height };
  const context = {
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    fillStyle: "",
    getImageData: () => ({ data }),
  };
  class Canvas {
    width = 0;
    height = 0;
    getContext(): typeof context {
      return context;
    }
    toDataURL(): string {
      return samplePng;
    }
  }
  const canvas = new Canvas();
  vi.stubGlobal("OffscreenCanvas", undefined);
  vi.stubGlobal("HTMLCanvasElement", Canvas);
  vi.stubGlobal("document", { createElement: () => canvas });
  vi.stubGlobal("fetch", () =>
    Promise.resolve({ blob: () => Promise.resolve(new Blob()) })
  );
  vi.stubGlobal("createImageBitmap", () => Promise.resolve(image));
  return { image, context, canvas };
}

describe("raster geometry and color", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fits, center-crops, or stretches the same source into a square", async () => {
    const { image, context, canvas } = canvasFixture(96, 64);
    const input = { input: samplePng };
    const dimensions = { width: 48, height: 48 };
    expect((await executeTool(imageResizer, input, dimensions)).success).toBe(
      true
    );
    expect(canvas).toMatchObject({ width: 48, height: 32 });
    expect(context.drawImage).toHaveBeenLastCalledWith(image, 0, 0, 48, 32);
    expect(
      (await executeTool(imageResizer, input, { ...dimensions, fit: "cover" }))
        .success
    ).toBe(true);
    expect(canvas).toMatchObject(dimensions);
    expect(context.drawImage).toHaveBeenLastCalledWith(
      image,
      16,
      0,
      64,
      64,
      0,
      0,
      48,
      48
    );
    expect(
      (
        await executeTool(imageResizer, input, {
          ...dimensions,
          maintainAspectRatio: false,
          fit: "cover",
        })
      ).success
    ).toBe(true);
    expect(context.drawImage).toHaveBeenLastCalledWith(image, 0, 0, 48, 48);
  });

  it("centers a portrait when filling a landscape frame", async () => {
    const { image, context } = canvasFixture(50, 120);
    const r = await executeTool(
      imageResizer,
      { input: samplePng },
      { width: 100, height: 60, fit: "cover" }
    );
    expect(r.success).toBe(true);
    expect(context.drawImage).toHaveBeenCalledWith(
      image,
      0,
      45,
      50,
      30,
      0,
      0,
      100,
      60
    );
  });

  it("never rounds the thin axis down to a zero-pixel canvas", async () => {
    const { canvas } = canvasFixture(4000, 1);
    for (const tool of [imageCompressor, imageResizer, thumbnailGenerator]) {
      const options = tool === imageResizer ? { width: 16 } : { maxWidth: 16 };
      expect(
        (await executeTool(tool, { input: samplePng }, options)).success
      ).toBe(true);
      expect(canvas).toMatchObject({ width: 16, height: 1 });
    }
    const result = await executeTool<{ output: string }>(
      aspectRatioCalculator,
      {
        width: 1,
        height: 4000,
        targetHeight: 16,
      }
    );
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain("At height 16px: width = 1px");
  });

  it("rejects fractional output dimensions", async () => {
    expect(
      (await executeTool(imageResizer, { input: samplePng }, { width: 5.5 }))
        .success
    ).toBe(false);
    expect(
      (await executeTool(aspectRatioCalculator, { width: 5, height: 9.2 }))
        .success
    ).toBe(false);
    for (const tool of [imageCompressor, thumbnailGenerator]) {
      expect(
        (await executeTool(tool, { input: samplePng }, { maxWidth: 23.5 }))
          .success
      ).toBe(false);
    }
  });

  it("paints the chosen opaque JPEG background before the image", async () => {
    const { context } = canvasFixture(96, 64);
    expect(
      (
        await executeTool(
          pngToJpg,
          { input: samplePng },
          { backgroundColor: "#abc" }
        )
      ).success
    ).toBe(true);
    expect(context.fillStyle).toBe("#AABBCC");
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 96, 64);
    expect(context.fillRect).toHaveBeenCalledBefore(context.drawImage);
    expect(
      (
        await executeTool(
          pngToJpg,
          { input: samplePng },
          { backgroundColor: "#0000" }
        )
      ).success
    ).toBe(false);
    expect(
      (
        await executeTool(
          duotone,
          { input: samplePng },
          { darkColor: "invalid" }
        )
      ).success
    ).toBe(false);
  });

  it("weights RGB by alpha, including a clear pixel beside an opaque one", async () => {
    canvasFixture(2, 1, new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]));
    const result = await executeTool<{ output: string }>(
      colorPickerFromImage,
      { input: samplePng },
      { x: 1, sampleSize: 2 }
    );
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain("RGBA: rgba(255, 0, 0, 0.50)");
  });

  it("counts both colors of alternating stripes and excludes clear pixels", async () => {
    const pixels = new Uint8ClampedArray(20000 * 4);
    for (let i = 0; i < pixels.length; i += 8)
      pixels.set([255, 0, 0, 255, 0, 0, 255, 255], i);
    pixels.fill(0, 0, 8);
    canvasFixture(200, 100, pixels);
    const result = await executeTool<{ output: string }>(dominantColors, {
      input: samplePng,
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain("#ff0000  RGB(255, 0, 0)  50.0%");
    expect(result.data.output).toContain("#0000ff  RGB(0, 0, 255)  50.0%");
    expect(result.data.output).not.toContain("#000000");
  });
});
