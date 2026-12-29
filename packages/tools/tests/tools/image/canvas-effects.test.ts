import { describe, it, expect } from "vitest";
import { applyEffect } from "../../../src/tools/image/canvas-effects";
describe("pixel filters on a canvas without native filter support", () => {
  it.each([
    ["grayscale", 1, [54, 54, 54]],
    ["invert", 1, [0, 255, 255]],
    ["sepia", 1, [100, 89, 69]],
    ["sepia", 0, [255, 0, 0]],
    ["sepia", 0.5, [178, 44, 35]],
    ["brightness", 0.5, [128, 0, 0]],
    ["contrast", 0, [128, 128, 128]],
    ["contrast", 2, [255, 0, 0]],
  ] as const)("%s with amount %s retains alpha", (mode, level, want) => {
    const data = new Uint8ClampedArray([255, 0, 0, 96]);
    applyEffect({ data, width: 1, height: 1 }, mode, level);
    expect(Array.from(data)).toEqual([...want, 96]);
  });
  it.each([1, 1.5, 2, 3, 5, 50])(
    "blur %d treats transparent surroundings symmetrically",
    (sigma) => {
      const width = 385,
        height = 343,
        data = new Uint8ClampedArray(width * height * 4);
      const center = (width * height - 1) * 2;
      for (let i = -4; i <= 4; i++)
        for (let j = -4; j <= 4; j++)
          data.set([40, 60, 80, 255], center + 4 * (i * width + j));
      applyEffect({ data, width, height }, "blur", sigma);
      for (const n of [5, 6, 7]) {
        const at = center + 4 * n;
        expect([...data.slice(at, at + 3)]).toEqual([40, 60, 80]);
        const alpha = data[at + 3]!;
        expect(alpha).toBeGreaterThan(0);
        expect(alpha).toBeLessThan(128);
        expect(data[center - 4 * n + 3]).toBe(alpha);
        expect(
          Math.abs(alpha - data[center - 4 * n * width + 3]!)
        ).toBeLessThanOrEqual(1);
      }
      expect(data[3]).toBe(0);
    }
  );
});
