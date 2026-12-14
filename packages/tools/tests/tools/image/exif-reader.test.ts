import type { ToolResult } from "../../../src/types";
import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { exifReader } from "../../../src/tools/image/exif-reader";
import { sampleJpeg } from "../../../src/tools/image/sample-images";

// Pillow 10.2 generated this 13 × 7 JPEG and independently read its little-endian
// camera and GPS directories. All field values are synthetic.
const cameraJpeg =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/4QEgRXhpZgAASUkqAAgAAAAFAA8BAgASAAAASgAAABABAgADAAAAQTEAABIBAwABAAAABgAAAGmHBAABAAAAXAAAACWIBAABAAAA4gAAAAAAAABUZXN0IG1hbnVmYWN0dXJlcgAHAJqCBQABAAAAtgAAAJ2CBQABAAAAvgAAACeIAwABAAAAkAEAAAOQAgAUAAAAxgAAAAqSBQABAAAA2gAAAAKgAwABAAAADQAAAAOgAwABAAAABwAAAAAAAAABAAAAfQAAAA4AAAAFAAAAMjAyNDowMjoyOSAxNjo1NToxMgAyAAAAAQAAAAIAAQACAAIAAABOAAAAAgAFAAMAAAAAAQAAAAAAACsAAAABAAAADAAAAAEAAAAzAAAAAQAAAP/bAEMACAYGBwYFCAcHBwkJCAoMFA0MCwsMGRITDxQdGh8eHRocHCAkLicgIiwjHBwoNyksMDE0NDQfJzk9ODI8LjM0Mv/AAAsIAAcADQEBEQD/xAAfAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgv/xAC1EAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+fr/2gAIAQEAAD8AKK//2Q==";
const read = (input: string): Promise<ToolResult<{ output: string }>> =>
  executeTool<{ output: string }>(exifReader, { input });

describe("JPEG EXIF metadata", () => {
  it("reads the published big-endian sample and matches its example", async () => {
    const result = await read(sampleJpeg);
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toBe(exifReader.meta.examples?.[0]?.output);
    expect(result.data.output).toContain("Software: utils.live sample");
  });

  it("inspects both TIFF directories and reports GPS presence privately", async () => {
    const result = await read(cameraJpeg);
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output.split("\n")).toEqual([
      "JPEG dimensions: 13 × 7 px",
      "Camera make: Test manufacturer",
      "Camera model: A1",
      "Orientation: 6 (Rotate 90° clockwise)",
      "Exposure time: 1/125 s",
      "Aperture: f/2.8",
      "ISO: 400",
      "Date taken: 2024:02:29 16:55:12",
      "Focal length: 50 mm",
      "EXIF pixel width: 13",
      "EXIF pixel height: 7",
      "GPS metadata: present (coordinates hidden)",
    ]);
  });

  it("reports dimensions when a JPEG only has a non-EXIF APP1 segment", async () => {
    const bytes = Buffer.from(cameraJpeg, "base64");
    bytes.write("XMP!", bytes.indexOf("Exif"));
    const result = await read(bytes.toString("base64"));
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toBe(
      "JPEG dimensions: 13 × 7 px\nNo EXIF metadata found."
    );
  });

  it("rejects a truncated JPEG header", async () => {
    const result = await read(cameraJpeg.slice(0, 64));
    if (result.success) throw new Error("Expected an input error");
    expect(result.error.message).toContain("JPEG headers are incomplete");
  });

  it("confines offsets to the EXIF segment even when more JPEG bytes follow", async () => {
    const bytes = Buffer.from(cameraJpeg, "base64");
    const tiff = bytes.indexOf("Exif") + 6;
    bytes.writeUInt32LE(400, tiff + 4);
    const result = await read(bytes.toString("base64"));
    if (result.success) throw new Error("Expected an input error");
    expect(result.error.message).toContain("invalid offset");
  });

  it("distinguishes undecodable base64", async () => {
    const result = await read("??");
    if (result.success) throw new Error("Expected an input error");
    expect(result.error.message).toContain("base64");
  });
});
