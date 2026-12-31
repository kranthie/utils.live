import { describe, expect, it } from "vitest";
import { getAllToolCards, getTool } from "@/lib/tools/get-tool";
import { exampleAnchors, exampleFixture } from "@/lib/tools/example-fixture";

describe("public example fixtures", () => {
  it("preserves inputs, options and result semantics across the published catalog", () => {
    const cards = getAllToolCards();
    expect(cards.length).toBeGreaterThanOrEqual(724);
    const kinds = new Set<string>();
    for (const { id } of cards) {
      const [category, slug] = id.split("/");
      const { examples } = getTool(category!, slug!)!;
      expect(examples.length, id).toBeGreaterThan(0);
      const anchors = exampleAnchors(examples);
      expect(new Set(anchors).size).toBe(examples.length);
      for (const [index, example] of examples.entries()) {
        const anchor = anchors[index]!;
        const json = exampleFixture("en", id, anchor, example);
        const saved = JSON.parse(json) as {
          outputKind: string;
          sampleOutput?: string;
          expectedOutput?: string;
        };
        expect(saved, id).toMatchObject({
          version: 1,
          tool: id,
          title: example.title,
          url:
            "https://utils.live/en/tools/" +
            id +
            "#" +
            encodeURIComponent(anchor),
          input: example.input,
          options: example.options ?? {},
          outputKind: example.outputKind ?? "exact",
        });
        kinds.add(saved.outputKind);
        if (example.outputKind) {
          expect(saved, id).not.toHaveProperty("expectedOutput");
          if (example.outputKind === "image")
            expect(saved).not.toHaveProperty("sampleOutput");
          else expect(saved.sampleOutput, id).toBe(example.output);
        } else expect(saved.expectedOutput, id).toBe(example.output);
      }
    }
    expect([...kinds].sort()).toEqual([
      "description",
      "exact",
      "excerpt",
      "image",
      "variable",
    ]);
  });

  it("keeps significant whitespace, empty strings and large numeric text without spreading other fields", () => {
    const input = '{"id":9007199254740993}\r\n';
    const example = { title: "Message", input, output: "", internal: "local" };
    const fixture = JSON.parse(
      exampleFixture("en", "text/trimmer", "example-message", example)
    ) as { input: string; expectedOutput: string };
    expect(fixture.input).toBe(input);
    expect(fixture.expectedOutput).toBe("");
    expect(fixture).not.toHaveProperty("internal");
  });
});
