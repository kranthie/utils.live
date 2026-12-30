import { describe, it, expect } from "vitest";
import {
  byteOrderMarks,
  charsetSamples,
  inspectCharsetFile,
  withoutMarkName,
} from "@/lib/tools/charset-file";

describe("charset files", () => {
  it.each(charsetSamples)(
    "decodes the $label sample from the advertised bytes",
    ({ label, bytes }) => {
      const report = inspectCharsetFile(new Uint8Array(bytes));
      expect(report.candidates).toContainEqual({
        encoding: label,
        text: "café",
      });
      expect(report.initialEncoding).toBe(label === "UTF-16LE" ? label : "");
      if (label === "UTF-8") {
        expect(report.candidates).toContainEqual({
          encoding: "Windows-1252",
          text: "cafÃ©",
        });
      }
    }
  );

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

describe("byte order mark choices", () => {
  it("keeps the leading zero bytes in UTF-16LE when told to use the short signature", () => {
    const bytes = new Uint8Array([255, 254, 0, 0, 65, 0, 0, 0]);
    const choices = byteOrderMarks(bytes);
    expect(choices.map((mark) => mark.encoding)).toEqual([
      "UTF-32LE",
      "UTF-16LE",
    ]);
    expect(inspectCharsetFile(bytes, choices[1]).candidates[0]?.text).toBe(
      "\0A\0"
    );
  });
  it("recognizes complete signatures only at the start", () => {
    for (const value of [
      [],
      [255],
      [239, 187],
      [65, 239, 187, 191],
      [0, 0, 254],
    ]) {
      expect(byteOrderMarks(new Uint8Array(value))).toHaveLength(0);
    }
  });
  it("preserves common data suffixes and gives unknown types a text suffix", () => {
    expect(withoutMarkName("alpha.raw.CSV")).toBe("alpha.raw.no-bom.CSV");
    expect(withoutMarkName("export.dat")).toBe("export.dat.no-bom.txt");
    expect(withoutMarkName("té\u202est.txt")).toBe("tést.no-bom.txt");
  });
});
