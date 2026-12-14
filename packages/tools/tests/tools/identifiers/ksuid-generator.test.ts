import { describe, it, expect, vi } from "vitest";
import { executeTool } from "../../../src/core/executor";
import { ksuidGenerator } from "../../../src/tools/identifiers/ksuid-generator";

describe("KSUID Generator", () => {
  it("should generate a 27-character KSUID", async () => {
    const result = await executeTool(ksuidGenerator, { count: 1 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect((result.data as Record<string, unknown>).output).toHaveLength(27);
      // Base62 alphabet
      expect((result.data as Record<string, unknown>).output).toMatch(
        /^[0-9A-Za-z]{27}$/
      );
    }
  });

  it("should generate multiple unique KSUIDs", async () => {
    const result = await executeTool(ksuidGenerator, { count: 5 });
    expect(result.success).toBe(true);
    if (result.success) {
      const ids = String((result.data as Record<string, unknown>).output).split(
        "\n"
      );
      expect(ids).toHaveLength(5);
      const unique = new Set(ids);
      expect(unique.size).toBe(5);
    }
  });

  it("sorts KSUIDs from different seconds in chronological order", async () => {
    const now = vi.spyOn(Date, "now");
    try {
      now.mockReturnValueOnce(1700000000000).mockReturnValueOnce(1700000001000);
      const result = await executeTool<{ output: string }>(ksuidGenerator, {
        count: 2,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const ids = result.data.output.split("\n");
        expect(ids).toHaveLength(2);
        expect(ids[0]! < ids[1]!).toBe(true);
      }
    } finally {
      now.mockRestore();
    }
  });
});
