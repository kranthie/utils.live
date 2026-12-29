import { describe, it, expect } from "vitest";
import { primeChecker } from "../../../src/tools/math/prime-checker";
import { executeTool } from "../../../src/core/executor";

describe("primeChecker", () => {
  it("should have correct metadata", () => {
    expect(primeChecker.meta.id).toBe("math/prime-checker");
    expect(primeChecker.meta.category).toBe("math");
  });

  it("shares the existing divisor only for a composite number", async () => {
    expect(await executeTool(primeChecker, { input: "91" })).toMatchObject({
      success: true,
      data: {
        output: "91 is not a prime number. 91 = 7 × 13.",
        smallestFactor: 7,
      },
    });
    for (const input of ["1", "97"]) {
      const result = await executeTool(primeChecker, { input });
      expect(result.success).toBe(true);
      expect(result).not.toHaveProperty("data.smallestFactor");
    }
  });

  it.each([
    ["2", "2 is a prime number"],
    ["3", "3 is a prime number"],
    ["  +00097 ", "97 is a prime number"],
    ["18", "18 is not a prime number. 18 = 2 × 9."],
    ["15", "15 is not a prime number. 15 = 3 × 5."],
    ["25", "25 is not a prime number. 25 = 5 × 5."],
    ["91", "91 is not a prime number. 91 = 7 × 13."],
    ["121", "121 is not a prime number. 121 = 11 × 11."],
    [
      "9007199254740991",
      "9007199254740991 is not a prime number. 9007199254740991 = 6361 × 1416003655831.",
    ],
  ])("checks %s", async (input, output) => {
    expect(await executeTool(primeChecker, { input })).toMatchObject({
      success: true,
      data: { output },
    });
  });

  it.each(["1", "0", "-17"])(
    "explains why %s is outside the prime numbers",
    async (input) => {
      expect(await executeTool(primeChecker, { input })).toMatchObject({
        success: true,
        data: {
          output: `${input} is not a prime number. Prime numbers are integers greater than 1.`,
        },
      });
    }
  );

  it.each([
    "",
    "17.5",
    "17abc",
    "1e3",
    "0x11",
    "9007199254740992",
    "-9007199254740992",
  ])("rejects %s", async (input) => {
    expect(await executeTool(primeChecker, { input })).toMatchObject({
      success: false,
    });
  });
});
