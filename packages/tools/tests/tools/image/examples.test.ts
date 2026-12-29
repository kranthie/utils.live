import { describe, expect, it } from "vitest";
import * as imageTools from "../../../src/tools/image";
import { executeTool } from "../../../src/core/executor";
import {
  samplePng,
  samplePngBase64,
  sampleJpeg,
  sampleChangedPng,
  sampleWebp,
} from "../../../src/tools/image/sample-images";

describe("image tool examples", () => {
  it.each([samplePng, sampleJpeg, sampleWebp])(
    "counts decoded bytes and recognizes raw image data %#",
    async (src) => {
      const [type, value] = src.split(",");
      const bytes = Buffer.from(value!, "base64");
      for (const input of [
        src,
        value!,
        value!.replace(/=+$/, ""),
        value!.slice(0, 16) + "\n" + value!.slice(16),
      ]) {
        const result = await executeTool(imageTools.imageInfo, { input });
        if (!result.success) throw new Error(result.error.message);
        const report = (result.data as { output: string }).output;
        expect(report).toContain("MIME type: " + type!.slice(5).split(";")[0]);
        expect(report).toContain("File size: " + bytes.length + " B");
      }
    }
  );
  it.each(
    Object.values(imageTools).map((tool) => [tool.meta.id, tool] as const)
  )("%s accepts its documented example and options", async (_, tool) => {
    for (const example of tool.meta.examples ?? []) {
      const input =
        typeof example.input === "string"
          ? { input: example.input }
          : example.input;
      for (const value of Object.values(input)) {
        if (typeof value !== "string") continue;
        if (value.startsWith("data:image/") || value.startsWith("iVBOR")) {
          const encoded = value.slice(value.indexOf(",") + 1);
          const bytes = Buffer.from(encoded, "base64");
          expect(bytes.toString("base64")).toBe(encoded);
          expect(bytes.length).toBeGreaterThan(32);
        }
      }
      const result = await executeTool(tool, input, example.options);
      expect(result.success).toBe(true);
    }
  });
  it("supplies the actual file formats demonstrated by the tools", () => {
    expect(samplePng).toBe("data:image/png;base64," + samplePngBase64);
    expect(sampleChangedPng).not.toBe(samplePng);
    const png = Buffer.from(samplePngBase64, "base64");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([96, 64]);
    expect(png.subarray(-8, -4).toString()).toBe("IEND");
    expect(
      Buffer.from(sampleWebp.split(",")[1]!, "base64").toString("ascii", 8, 12)
    ).toBe("WEBP");
    expect(
      Buffer.from(sampleJpeg.split(",")[1]!, "base64").includes(
        Buffer.from("Exif\0\0")
      )
    ).toBe(true);
  });
});
