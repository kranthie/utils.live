import { describe, expect, it } from "vitest";
import { base64ToBytes, bytesToBase64 } from "../../src/core/base64-bytes";
import { base64Encode } from "../../src/tools/encoding/base64-encode";

describe("Base64 bytes", () => {
  it("preserves every byte across chunk boundaries in both alphabets", () => {
    const bytes = Uint8Array.from(
      { length: 256 * 1024 + 1 },
      (_, i) => i % 256
    );
    for (const urlSafe of [true, false]) {
      const expected = Buffer.from(bytes).toString(
        urlSafe ? "base64url" : "base64"
      );
      expect(bytesToBase64(bytes, urlSafe)).toBe(expected);
      expect(Buffer.from(base64ToBytes(expected, urlSafe))).toEqual(
        Buffer.from(bytes)
      );
    }
  });
  it("encodes a large UTF-8 text through the normal tool entry point", () => {
    const text = "ß🙂".repeat(40000);
    expect(base64Encode.execute({ input: text })).toEqual({
      output: Buffer.from(text).toString("base64"),
    });
  });
  it("accepts MIME folding, valid unpadded inputs and empty files", () => {
    expect([...base64ToBytes(" /w\r\n== ")]).toEqual([255]);
    expect([...base64ToBytes("_w", true)]).toEqual([255]);
    expect(base64ToBytes("").byteLength).toBe(0);
    expect(bytesToBase64(new Uint8Array())).toBe("");
  });
  it("rejects malformed lengths, padding and alphabet mismatches", () => {
    for (const text of [
      "A",
      "A=",
      "==",
      "AQ=",
      "AQ===",
      "AA=A",
      "AA💾",
      "_w==",
    ])
      expect(() => base64ToBytes(text)).toThrow();
    expect(() => base64ToBytes("/w==", true)).toThrow();
  });
});
