import { describe, it, expect } from "vitest";
import {
  samplePng,
  sampleJpeg,
  sampleWebp,
} from "../../../../packages/tools/src/tools/image/sample-images";
import {
  localImage,
  imageBytes,
  fileKind,
  projectedPixel,
  pictureFormat,
  analysisFor,
} from "@/lib/tools/image-workspace";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { getTool } from "@/lib/tools/get-tool";
import { getToolVariant } from "@/app/[locale]/tools/[category]/[tool]/layouts/utils";

describe("picture workspaces", () => {
  it.each([
    "https://example.org/image.jpg",
    "file:///source.png",
    "javascript:void 0",
    "data:application/json;base64,e30=",
    "data:image/png;base64,AAAA\n data:image/png;base64,BBBB",
    "<img>",
  ])("never uses %s as an image source", (value) => {
    expect(localImage(value)).toBeUndefined();
  });
  it("uses the original image bytes and MIME type, including padding", () => {
    const source = "data:image/jpeg;base64,AAE=";
    expect(localImage(source)).toBe(source);
    expect(pictureFormat(source)).toBe("jpeg");
    expect(imageBytes(source)).toBe(2);
    expect(localImage(" AA E= ")).toBe("data:image/png;base64,AA E=");
    expect(
      fileKind({ type: "", name: "PHOTO.JPG" }, ["image/jpeg", ".jpg"])
    ).toBe("image/jpeg");
    expect(
      fileKind({ type: "text/html", name: "fake.jpg" }, ["image/jpeg", ".jpg"])
    ).toBeUndefined();
  });
  it.each([samplePng, sampleJpeg, sampleWebp])(
    "matches bare and wrapped image prefixes to the original type",
    (source) => {
      const raw = source.slice(source.indexOf(",") + 1);
      expect(localImage(raw)).toBe(source);
      const wrapped = raw.slice(0, 6) + "\r\n" + raw.slice(6);
      expect(pictureFormat(localImage(wrapped)!)).toBe(pictureFormat(source));
      expect(imageBytes(localImage(wrapped)!)).toBe(imageBytes(source));
    }
  );
  it("maps scaled coordinates and clamps the last pixel", () => {
    const display = { left: 50, top: 90, width: 90, height: 60 };
    const size = { width: 9, height: 6 };
    expect(projectedPixel({ x: 50, y: 80 }, display, size)).toEqual({
      x: 0,
      y: 0,
    });
    expect(projectedPixel({ x: 140, y: 150 }, display, size)).toEqual({
      x: 8,
      y: 5,
    });
  });
  it("renders the diff PNG, separately from its counts", () => {
    const { meta, ui, inputSchema } = getTool("image", "image-diff")!;
    expect(getToolVariant(meta, inputSchema, ["diff"])).toBe("standard");
    expect(ui.outputRenderer).toBe("image");
    const data = {
      original: "a",
      modified: "b",
      changedPixels: 0,
      totalPixels: 300,
    };
    expect(presentStandardResult(data, meta.id).output).toBe("b");
    expect(analysisFor(meta.id, data)).toEqual({
      original: "a",
      changedPixels: 0,
      totalPixels: 300,
    });
  });
  it.each(["image-to-data-url", "image-to-base64", "aspect-ratio-calculator"])(
    "retains text results for %s",
    (id) => {
      expect(getTool("image", id)?.ui.outputRenderer).toBe("code");
    }
  );
});
