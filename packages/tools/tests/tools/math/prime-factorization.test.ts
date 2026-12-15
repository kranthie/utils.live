import { describe, it, expect } from "vitest";
import { primeFactorization } from "../../../src/tools/math/prime-factorization";
import { executeTool } from "../../../src/core/executor";

describe("primeFactorization", () => {
  it("should have correct metadata", () => {
    expect(primeFactorization.meta.id).toBe("math/prime-factorization");
    expect(primeFactorization.meta.category).toBe("math");
  });

  it("should factorize 12", async () => {
    const result = await executeTool(primeFactorization, { input: "12" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect((result.data as Record<string, unknown>).output).toContain("2");
      expect((result.data as Record<string, unknown>).output).toContain("3");
    }
  });

  it("should handle prime number input", async () => {
    const result = await executeTool(primeFactorization, { input: "13" });
    expect(result.success).toBe(true);
    if (result.success)
      expect((result.data as Record<string, unknown>).output).toContain("13");
  });

  it("should factorize powers of 2", async () => {
    const result = await executeTool(primeFactorization, { input: "64" });
    expect(result.success).toBe(true);
    if (result.success)
      expect((result.data as Record<string, unknown>).output).toContain("2");
  });

  it.each(["17.5", "17x", "1e3", "9007199254740992", "0", "1"])(
    "rejects %s",
    async (input) => {
      expect(await executeTool(primeFactorization, { input })).toMatchObject({
        success: false,
      });
    }
  );

  it("shows the exact divisions", async () => {
    expect(
      await executeTool(primeFactorization, { input: " +0084 " })
    ).toMatchObject({
      data: {
        output:
          "84 = 2^2 × 3 × 7\n\n84 ÷ 2 = 42\n42 ÷ 2 = 21\n21 ÷ 3 = 7\n7 ÷ 7 = 1",
      },
    });
  });

  it.each([
    ["360", [2, 2, 2, 3, 3, 5]],
    ["2027", [2027]],
    ["4503599627370496", Array<number>(52).fill(2)],
    ["9007199254740991", [6361, 69431, 20394401]],
  ] as const)("returns exact tree leaves for %s", async (input, factors) => {
    expect(await executeTool(primeFactorization, { input })).toMatchObject({
      success: true,
      data: { factors },
    });
  });

  it("can stop a large calculation between batches", async () => {
    const controller = new AbortController();
    const result = executeTool(
      primeFactorization,
      { input: "9007199254740881" },
      undefined,
      controller.signal
    );
    controller.abort();
    expect(await result).toMatchObject({ success: false });
  });
});
