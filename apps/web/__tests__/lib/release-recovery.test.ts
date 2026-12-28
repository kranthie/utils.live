import { describe, expect, it } from "vitest";
import { isAssetLoadError } from "@/lib/release-recovery";

describe("static deployment failures", () => {
  it.each([
    "Failed to load chunk /_next/static/chunks/a.js from module 1",
    "Loading chunk 42 failed.\n(error: https://utils.live/_next/static/a.js)",
    "Failed to fetch dynamically imported module: https://utils.live/_next/static/b.js",
    "error loading dynamically imported module: https://utils.live/_next/static/b.js",
  ])("recognizes %s", (message) => {
    expect(isAssetLoadError(new Error(message))).toBe(true);
  });

  it("allows unexpected errors and normal validation messages through", () => {
    const typed = new Error("chunk");
    typed.name = "ChunkLoadError";
    expect(isAssetLoadError(typed)).toBe(true);
    for (const value of [
      undefined,
      "ChunkLoadError",
      new Error("Failed to load image"),
      new Error("Invalid input: Failed to load chunk /_next/static/a.js"),
      new Error("Failed to load chunk /input.js"),
      new Error("Invalid value /_next/static/chunks/test.js"),
    ]) {
      expect(isAssetLoadError(value)).toBe(false);
    }
  });
});
