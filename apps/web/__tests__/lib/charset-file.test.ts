import { describe, it, expect } from "vitest";
import { inspectCharsetFile } from "@/lib/tools/charset-file";

describe("charset files", () => {
  it.each([
    [[0xff, 0xfe, 0xe9, 0], "UTF-16LE", "é"],
    [[0xfe, 0xff, 0, 0xe9], "UTF-16BE", "é"],
    [[0xef, 0xbb, 0xbf, 65], "UTF-8", "A"],
  ])("recognizes a valid marked file", (bytes, encoding, text) => {
    expect(inspectCharsetFile(new Uint8Array(bytes))).toMatchObject({
      evidence: { kind: "validMark", encoding },
      initialEncoding: encoding,
      candidates: [{ encoding, text }],
    });
  });
  it.each([
    [[0xff, 0xfe, 0x41], "invalidMark", "UTF-16LE"],
    [[0xff, 0xfe, 0, 0, 65, 0, 0, 0], "unsupportedMark", "UTF-32LE"],
    [[0, 0, 0xfe, 0xff], "unsupportedMark", "UTF-32BE"],
    [[0xef, 0xbb, 0xbf, 0xfe], "invalidMark", "UTF-8"],
  ])(
    "blocks malformed or unsupported marked files",
    (bytes, kind, encoding) => {
      expect(inspectCharsetFile(new Uint8Array(bytes))).toMatchObject({
        evidence: { kind, encoding },
        candidates: [],
        initialEncoding: "",
      });
    }
  );
  it("compares plausible decodings without guessing a winner", () => {
    expect(inspectCharsetFile(new Uint8Array([0xc3, 0xa9]))).toMatchObject({
      evidence: { kind: "validUtf8" },
      candidates: [{ text: "é" }, { text: "Ã©" }],
      initialEncoding: "",
    });
    expect(inspectCharsetFile(new Uint8Array([0xe9]))).toMatchObject({
      evidence: { kind: "invalidUtf8" },
      candidates: [{ text: "é" }],
      initialEncoding: "",
    });
    expect(inspectCharsetFile(new Uint8Array([65]))).toMatchObject({
      evidence: { kind: "identicalText" },
      initialEncoding: "",
    });
  });
});
