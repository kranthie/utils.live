import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  computeSriDigests,
  sriAlgorithms,
  verifySriDigests,
} from "../../src/core/subresource-integrity";

const fixture = new Uint8Array([
  0xef, 0xbb, 0xbf, 0x61, 0x0d, 0x0a, 0x00, 0xff,
]);

describe("SRI asset digests", () => {
  it.each([fixture, new Uint8Array()])(
    "hashes original bytes with all three algorithms",
    async (bytes) => {
      const hashes = await computeSriDigests(bytes);
      for (const algorithm of sriAlgorithms) {
        expect(hashes[algorithm]).toBe(
          algorithm + "-" + createHash(algorithm).update(bytes).digest("base64")
        );
      }
    }
  );

  it("uses only the strongest supported algorithm and accepts alternatives of that strength", async () => {
    const asset = await computeSriDigests(fixture);
    const other = await computeSriDigests(new Uint8Array());
    expect(verifySriDigests(asset.sha256 + " " + other.sha512, asset)).toEqual({
      status: "mismatch",
      algorithm: "sha512",
    });
    expect(
      verifySriDigests(
        'integrity="' + other.sha512 + "\n" + asset.sha512 + '"',
        asset
      )
    ).toEqual({ status: "match", algorithm: "sha512" });
    expect(
      verifySriDigests("unknown-xyz " + asset.sha384 + "?opt", asset)
    ).toEqual({ status: "match", algorithm: "sha384" });
    expect(
      verifySriDigests(
        asset.sha512.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
        asset
      )
    ).toEqual({ status: "match", algorithm: "sha512" });
  });

  it("does not report a match for unusable metadata or a malformed stronger algorithm", async () => {
    const asset = await computeSriDigests(fixture);
    for (const value of [
      "",
      "unknown-abc",
      "sha512-",
      "sha256-abcd",
      asset.sha256 + " sha512-x",
      'integrity="' + asset.sha384,
      'integrity="sha512-wrong ' + asset.sha384,
      '<script integrity="' + asset.sha384 + '">',
    ]) {
      expect(verifySriDigests(value, asset)).toEqual({ status: "invalid" });
    }
  });
});
