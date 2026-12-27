import { describe, it, expect } from "vitest";
import { jsonDiff } from "../../../src/tools/json/diff";
import { jsonPathQuery } from "../../../src/tools/json/path-query";
import { executeTool } from "../../../src/core/executor";
import { ToolTier } from "../../../src/types";

interface DiffOutput {
  output: string;
  patch: string;
  identical: boolean;
  differences: Array<{
    path: string;
    pointer: string;
    type: "added" | "removed" | "changed" | "type_changed";
    oldValue?: unknown;
    newValue?: unknown;
    oldValueJson?: string;
    newValueJson?: string;
  }>;
  summary: {
    added: number;
    removed: number;
    changed: number;
    total: number;
  };
}

describe("jsonDiff", () => {
  describe("metadata", () => {
    it("should have correct metadata", () => {
      expect(jsonDiff.meta.id).toBe("json/diff");
      expect(jsonDiff.meta.name).toBe("JSON Diff");
      expect(jsonDiff.meta.category).toBe("json");
      expect(jsonDiff.meta.tier).toBe(ToolTier.CLIENT);
      expect(jsonDiff.meta.keywords).toContain("json");
      expect(jsonDiff.meta.keywords).toContain("diff");
      expect(jsonDiff.meta.keywords).toContain("compare");
    });
  });

  describe("execute", () => {
    describe("exact values and paths", () => {
      it.each([
        ["9007199254740992", "9007199254740993"],
        ["0.100000000000000001", "0.100000000000000002"],
        ["-1e-1000", "0"],
        ["1e9007199254740992", "1e9007199254740993"],
      ])(
        "distinguishes %s from %s and exports both tokens",
        async (old, next) => {
          const result = await executeTool<DiffOutput>(jsonDiff, {
            input1: `{"id":${old}}`,
            input2: `{"id":${next}}`,
          });
          expect(result.success).toBe(true);
          if (!result.success) return;
          expect(result.data).toMatchObject({
            identical: false,
            differences: [{ path: "$.id", type: "changed" }],
            summary: { total: 1, changed: 1 },
          });
          expect(result.data.output).toContain(`"oldValue": ${old}`);
          expect(result.data.output).toContain(`"newValue": ${next}`);
          expect(JSON.parse(result.data.output)).toMatchObject({
            identical: false,
          });
        }
      );

      it("compares magnitudes, decoded strings and object members independent of formatting", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1:
            '{"x":[-0.0,10.00,0.001230,1e9007199254740993],"y":"\\u0041"}',
          input2: '{"y":"A","x":[0,1e+1,123e-5,10e9007199254740992]}',
        });
        expect(result).toMatchObject({
          success: true,
          data: { identical: true, differences: [] },
        });
      });

      it("preserves large values inside added, removed and replaced subtrees", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"removed":[9007199254740993],"a":1e700}',
          input2: '{"added":{"id":9007199254740995},"a":"1e700"}',
        });
        expect(result.success).toBe(true);
        if (!result.success) return;
        expect(result.data.differences).toEqual([
          {
            path: "$.removed",
            pointer: "/removed",
            type: "removed",
            oldValueJson: "[9007199254740993]",
          },
          {
            path: "$.a",
            pointer: "/a",
            type: "type_changed",
            oldValueJson: "1e700",
            newValue: "1e700",
            newValueJson: '"1e700"',
          },
          {
            path: "$.added",
            pointer: "/added",
            type: "added",
            newValueJson: '{"id":9007199254740995}',
          },
        ]);
        expect(result.data.output).toContain('"oldValue": [9007199254740993]');
        expect(result.data.output).toContain(
          '"newValue": {"id":9007199254740995}'
        );
        expect(result.data.output).toContain('"oldValue": 1e700');
        expect(result.data.output).toContain('"newValue": "1e700"');
      });

      it("returns unambiguous paths that JSON Path Query can select", async () => {
        const input2 = JSON.stringify({
          "a.b": 1,
          a: { b: 2 },
          "": 3,
          'k"[]': 4,
          "0": 5,
        });
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"a":{"b":0}}',
          input2,
        });
        expect(result.success).toBe(true);
        if (!result.success) return;
        const paths = result.data.differences.map((d) => d.path);
        expect(new Set(paths).size).toBe(5);
        for (const { path, newValue } of result.data.differences) {
          const selected = await executeTool(
            jsonPathQuery,
            { input: input2 },
            { query: path }
          );
          expect(selected).toMatchObject({
            success: true,
            data: { output: String(newValue) },
          });
        }
      });

      it("treats inherited names as ordinary own keys", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"constructor":1,"toString":2}',
          input2: '{"__proto__":3}',
        });
        expect(result).toMatchObject({
          success: true,
          data: {
            differences: [
              { path: "$.constructor", type: "removed", oldValue: 1 },
              { path: "$.toString", type: "removed", oldValue: 2 },
              { path: "$.__proto__", type: "added", newValue: 3 },
            ],
          },
        });
      });

      it.each([
        ['{"id":0,"\\u0069d":1}', "{}", "first"],
        ["{}", '{"items":[1e400,{"id":0,"id":1}]}', "second"],
      ])(
        "rejects ambiguous duplicates with an input label",
        async (input1, input2, side) => {
          const result = await executeTool(jsonDiff, { input1, input2 });
          expect(result.success).toBe(false);
          if (!result.success) {
            expect(result.error.code).toBe("INPUT_INVALID_FORMAT");
            expect(result.error.message).toContain(
              `Duplicate key "id" in the ${side} input`
            );
          }
        }
      );

      it("bounds repeated paths in large reports", async () => {
        const key = "x".repeat(12000);
        const result = await executeTool(jsonDiff, {
          input1: JSON.stringify({ [key]: [] }),
          input2: JSON.stringify({
            [key]: Array.from({ length: 1000 }, () => true),
          }),
        });
        expect(result).toMatchObject({
          success: false,
          error: { code: "LIMIT_SIZE" },
        });
      });

      it("matches the documented reports byte for byte", async () => {
        for (const example of jsonDiff.meta.examples!) {
          const result = await executeTool<DiffOutput>(jsonDiff, example.input);
          expect(result).toMatchObject({
            success: true,
            data: { output: example.output },
          });
        }
      });
    });

    describe("JSON Patch", () => {
      async function compare(
        input1: string,
        input2: string
      ): Promise<DiffOutput> {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1,
          input2,
        });
        if (!result.success) throw new Error(result.error.message);
        return result.data;
      }

      it("escapes pointer tokens separately from JSON string escaping", async () => {
        const key = 'a/"b~1';
        const original = { [key]: { "": "old" } };
        const modified = { [key]: { "": "new", "~": 2 } };
        const { patch, differences } = await compare(
          JSON.stringify(original),
          JSON.stringify(modified)
        );
        expect(differences.map((d) => d.pointer)).toEqual([
          '/a~1"b~01/',
          '/a~1"b~01/~0',
        ]);
        expect(JSON.parse(patch)).toEqual([
          { op: "replace", path: '/a~1"b~01/', value: "new" },
          { op: "add", path: '/a~1"b~01/~0', value: 2 },
        ]);
      });

      it("keeps the empty root pointer distinct from an empty key and supports null", async () => {
        const root = await compare('{"a":1}', "null");
        expect(root.differences[0]?.pointer).toBe("");
        expect(JSON.parse(root.patch)).toEqual([
          { op: "replace", path: "", value: null },
        ]);
        const field = await compare("{}", '{"":null}');
        expect(JSON.parse(field.patch)).toEqual([
          { op: "add", path: "/", value: null },
        ]);
      });

      it("applies nested array operations sequentially without shifting later indices", async () => {
        const original = [[0, 1, 2, 3], [4], [5], [6]];
        const modified = [[7], [4, 8, 9]];
        const { patch } = await compare(
          JSON.stringify(original),
          JSON.stringify(modified)
        );
        const operations = JSON.parse(patch) as Array<{
          op: "replace" | "add" | "remove";
          path: string;
          value?: number;
        }>;
        for (const { op, path, value } of operations) {
          const indices = path.slice(1).split("/").map(Number);
          const index = indices.pop()!;
          const parent: unknown[] = indices.length
            ? original[indices[0]!]!
            : original;
          expect(index).toBeLessThanOrEqual(
            parent.length - (op === "add" ? 0 : 1)
          );
          if (op === "remove") parent.splice(index, 1);
          else if (op === "add") parent.splice(index, 0, value);
          else parent[index] = value;
        }
        expect(original).toEqual(modified);
      });

      it("keeps exact displayed and exported numbers, escapes and nested literals", async () => {
        const { patch, differences } = await compare(
          '{"id":9007199254740992,"items":[]}',
          '{"id":9007199254740993,"items":[{"v":1.0000000000000001,"s":"\\u0041"}]}'
        );
        expect(differences[0]).toMatchObject({
          oldValueJson: "9007199254740992",
          newValueJson: "9007199254740993",
        });
        expect(patch).toContain('"value": 9007199254740993');
        expect(patch).toContain(
          '"value": {"v":1.0000000000000001,"s":"\\u0041"}'
        );
      });

      it("does not patch formatting or key-order changes", async () => {
        const { patch } = await compare(
          '{"x":0.10, "y":1}',
          '{"y":1,"x":1e-1}'
        );
        expect(patch).toBe("[]");
      });
    });

    describe("identical JSON", () => {
      it("should detect identical objects", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"name": "test", "value": 123}',
          input2: '{"name": "test", "value": 123}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(true);
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(0);
          expect(
            (
              (result.data as Record<string, unknown>).summary as Record<
                string,
                unknown
              >
            ).total
          ).toBe(0);
        }
      });

      it("should detect identical arrays", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "[1, 2, 3]",
          input2: "[1, 2, 3]",
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(true);
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(0);
        }
      });

      it("should detect identical nested objects", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"a": {"b": {"c": 1}}}',
          input2: '{"a": {"b": {"c": 1}}}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(true);
        }
      });

      it("should detect identical primitives", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '"hello"',
          input2: '"hello"',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(true);
        }
      });
    });

    describe("added keys", () => {
      it("should detect added keys", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"name": "test"}',
          input2: '{"name": "test", "age": 25}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(
            false
          );
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("added");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].path
          ).toBe("$.age");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].newValue
          ).toBe(25);
          expect(
            (
              (result.data as Record<string, unknown>).summary as Record<
                string,
                unknown
              >
            ).added
          ).toBe(1);
        }
      });

      it("should detect added array elements", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "[1, 2]",
          input2: "[1, 2, 3]",
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("added");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].path
          ).toBe("$[2]");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].newValue
          ).toBe(3);
        }
      });
    });

    describe("removed keys", () => {
      it("should detect removed keys", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"name": "test", "age": 25}',
          input2: '{"name": "test"}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(
            false
          );
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("removed");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].path
          ).toBe("$.age");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].oldValue
          ).toBe(25);
          expect(
            (
              (result.data as Record<string, unknown>).summary as Record<
                string,
                unknown
              >
            ).removed
          ).toBe(1);
        }
      });

      it("should detect removed array elements", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "[1, 2, 3]",
          input2: "[1, 2]",
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("removed");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].path
          ).toBe("$[2]");
        }
      });
    });

    describe("changed values", () => {
      it("should detect changed values", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"name": "test"}',
          input2: '{"name": "changed"}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(
            false
          );
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("changed");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].oldValue
          ).toBe("test");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].newValue
          ).toBe("changed");
          expect(
            (
              (result.data as Record<string, unknown>).summary as Record<
                string,
                unknown
              >
            ).changed
          ).toBe(1);
        }
      });

      it("should detect changed array values", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "[1, 2, 3]",
          input2: "[1, 5, 3]",
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("changed");
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].path
          ).toBe("$[1]");
        }
      });
    });

    describe("type changes", () => {
      it("should detect type changes", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"value": "123"}',
          input2: '{"value": 123}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(
            false
          );
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("type_changed");
          expect(
            (
              (result.data as Record<string, unknown>).summary as Record<
                string,
                unknown
              >
            ).changed
          ).toBe(1);
        }
      });

      it("should detect object to array type change", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"value": {"a": 1}}',
          input2: '{"value": [1]}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("type_changed");
        }
      });

      it("should detect null to value type change", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"value": null}',
          input2: '{"value": "hello"}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].type
          ).toBe("type_changed");
        }
      });
    });

    describe("complex scenarios", () => {
      it("should handle deeply nested changes", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"a": {"b": {"c": {"d": 1}}}}',
          input2: '{"a": {"b": {"c": {"d": 2}}}}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].path
          ).toBe("$.a.b.c.d");
        }
      });

      it("should handle multiple differences", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"a": 1, "b": 2, "c": 3}',
          input2: '{"a": 1, "b": 5, "d": 4}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(
            false
          );
          expect(
            (
              (result.data as Record<string, unknown>).summary as Record<
                string,
                unknown
              >
            ).total
          ).toBe(3); // b changed, c removed, d added
        }
      });

      it("should handle arrays within objects", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: '{"items": [1, 2, 3]}',
          input2: '{"items": [1, 2, 4]}',
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(
            (result.data as Record<string, unknown>).differences
          ).toHaveLength(1);
          expect(
            (
              (result.data as Record<string, unknown>).differences as Record<
                string,
                unknown
              >[]
            )[0].path
          ).toBe("$.items[2]");
        }
      });

      it("should handle empty objects", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "{}",
          input2: "{}",
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(true);
        }
      });

      it("should handle empty arrays", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "[]",
          input2: "[]",
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect((result.data as Record<string, unknown>).identical).toBe(true);
        }
      });
    });

    describe("error handling", () => {
      it("should return error for invalid first JSON", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "{invalid}",
          input2: "{}",
        });

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.code).toBe("JSON_PARSE_ERROR");
          expect(result.error.message).toContain("first input");
        }
      });

      it("should return error for invalid second JSON", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "{}",
          input2: "{invalid}",
        });

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.code).toBe("JSON_PARSE_ERROR");
          expect(result.error.message).toContain("second input");
        }
      });

      it("should return error for missing input1", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input2: "{}",
        });

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.code).toBe("INPUT_INVALID_TYPE");
        }
      });

      it("should return error for missing input2", async () => {
        const result = await executeTool<DiffOutput>(jsonDiff, {
          input1: "{}",
        });

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.code).toBe("INPUT_INVALID_TYPE");
        }
      });
    });
  });
});
