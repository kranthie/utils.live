import { describe, it, expect } from "vitest";
import { toolIntro } from "@/lib/tools/tool-intro";

describe("tool intros", () => {
  it("keeps the action and the specific details of a standard description", () => {
    expect(
      toolIntro(
        "Free online formatter — format JSON instantly in your browser. No data is stored. Preserves exact numbers."
      )
    ).toEqual("Format JSON. Preserves exact numbers.");
  });
  it("leaves custom text intact", () => {
    const copy =
      "Test matches, positions and capture groups. Save a suite on this device.";
    expect(toolIntro(copy)).toBe(copy);
  });
});
