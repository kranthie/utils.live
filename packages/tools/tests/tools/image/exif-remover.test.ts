import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { exifReader } from "../../../src/tools/image/exif-reader";
import { exifRemover } from "../../../src/tools/image/exif-remover";
import {
  sampleMetadataJpeg,
  samplePngBase64,
} from "../../../src/tools/image/sample-images";
import {
  stripJpegMetadata,
  stripPngMetadata,
} from "../../../src/tools/image/strip-image-metadata";

function chunk(type: string, payload: Buffer): Buffer {
  const bytes = Buffer.alloc(payload.length + 12);
  bytes.writeUInt32BE(payload.length);
  bytes.write(type, 4, "ascii");
  payload.copy(bytes, 8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}

const jpeg = Buffer.from(sampleMetadataJpeg.split(",")[1]!, "base64");
const png = Buffer.from(samplePngBase64, "base64");

describe("EXIF Remover", () => {
  it("strips metadata before and between progressive JPEG scans, and after EOI", async () => {
    const result = await executeTool(exifRemover, {
      input: sampleMetadataJpeg,
    });
    expect(result.success).toBe(true);
    if (!result.success) throw new Error(result.error?.message);
    const data = result.data as {
      output: string;
      removedSections: string[];
      bytesRemoved: number;
    };
    expect(data.removedSections).toEqual([
      "XMP",
      "Photoshop / IPTC",
      "EXIF",
      "COM",
      "EOI+",
    ]);
    const cleaned = Buffer.from(data.output.split(",")[1]!, "base64");
    expect(cleaned.length + data.bytesRemoved).toBe(jpeg.length);
    expect(cleaned.toString("latin1")).not.toMatch(
      /Exif|xmpmeta|Photoshop|private|fixture/i
    );
    expect(
      (await executeTool(exifReader, { input: data.output })).data
    ).toEqual({
      output: "JPEG dimensions: 17 × 9 px\nNo EXIF metadata found.",
    });
    expect(Buffer.from(stripJpegMetadata(cleaned).bytes)).toEqual(cleaned);
  });

  it("rejects MPF JPEGs so a compound photo cannot silently lose secondary images", () => {
    const mpf = Buffer.concat([
      jpeg.subarray(0, 2),
      Buffer.from([0xff, 0xe2, 0, 6]),
      Buffer.from("MPF\0"),
      jpeg.subarray(2),
    ]);
    expect(() => stripJpegMetadata(mpf)).toThrow(/Multi-picture JPEG/);
  });

  it("keeps the JFIF color hint and removes its thumbnail and trailing payload", () => {
    const app0 = jpeg.indexOf("JFIF\0") - 4;
    const body = Buffer.from(jpeg.subarray(app0, app0 + 18));
    const payload = Buffer.from("RGBprivate thumbnail");
    body.writeUInt16BE(16 + payload.length, 2);
    body[16] = 1;
    body[17] = 1;
    const changed = Buffer.concat([
      jpeg.subarray(0, app0),
      body,
      payload,
      jpeg.subarray(app0 + 18),
    ]);
    const result = stripJpegMetadata(changed);
    expect(result.removed).toContain("JFIF thumbnail");
    expect(Buffer.from(result.bytes)).toEqual(
      Buffer.from(stripJpegMetadata(jpeg).bytes)
    );
  });

  it("keeps PNG pixel chunks byte-for-byte and removes metadata, private chunks and post-IEND data", () => {
    const hidden = Buffer.from("fixture\0private document");
    const annotated = Buffer.concat([
      png.subarray(0, -12),
      chunk("tEXt", hidden),
      chunk("eXIf", hidden),
      chunk("iCCP", hidden),
      chunk("vpAg", hidden),
      png.subarray(-12),
      hidden,
    ]);
    const { bytes, removed } = stripPngMetadata(annotated);
    expect(Buffer.from(bytes)).toEqual(png);
    expect([...removed]).toEqual([
      "tEXt",
      "eXIf",
      "iCCP",
      "PNG ancillary",
      "IEND+",
    ]);
  });

  it("rejects incomplete images and malformed segment and chunk lengths", () => {
    const truncated = jpeg.subarray(
      0,
      jpeg.lastIndexOf(Buffer.from([0xff, 0xd9]))
    );
    expect(() => stripJpegMetadata(truncated)).toThrow(/incomplete/);
    expect(() =>
      stripJpegMetadata(Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, 0, 1, 0xff, 0xd9))
    ).toThrow();
    expect(() =>
      stripJpegMetadata(Uint8Array.of(0xff, 0xd8, 0xff, 0xd9))
    ).toThrow();
    const corrupt = Buffer.from(png);
    corrupt.writeUInt32BE(0xffffffff, 8);
    expect(() => stripPngMetadata(corrupt)).toThrow(/Invalid or incomplete/);
    expect(() => stripPngMetadata(png.subarray(0, -3))).toThrow();
    const badCrc = Buffer.from(png);
    badCrc[31] = badCrc[31]! ^ 1;
    expect(() => stripPngMetadata(badCrc)).toThrow(/checksum/);
    expect(() =>
      stripPngMetadata(
        Buffer.concat([
          png.subarray(0, -12),
          chunk("ABCD", Buffer.alloc(1)),
          png.subarray(-12),
        ])
      )
    ).toThrow(/critical/);
  });
});
