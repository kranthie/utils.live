import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import * as calculators from "../../../src/tools/math";

describe("published math results", () => {
  for (const tool of Object.values(calculators)) {
    for (const example of tool.meta.examples ?? []) {
      if (example.outputKind === "variable") continue;
      it(tool.meta.id + " · " + example.title, async () => {
        const input =
          typeof example.input === "string"
            ? { input: example.input }
            : example.input;
        const result = await executeTool<{ output: string }>(
          tool,
          input,
          example.options
        );
        if (!result.success) throw new Error(result.error.message);
        expect(result.data.output).toBe(example.output);
      });
    }
  }
});
