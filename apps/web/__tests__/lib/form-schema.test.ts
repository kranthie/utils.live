import { describe, expect, it } from "vitest";
import {
  fieldName,
  numericStep,
  parseFields,
  prepareFields,
  resolveField,
  newItem,
  type SchemaField,
} from "@/lib/tools/form-schema";

describe("schema-backed form controls", () => {
  it("preserves unknown fields and distinguishes an empty replacement from missing values", () => {
    const original = { input: "a", find: "a", extra: { enabled: false } };
    const schema = {
      properties: {
        replace: { type: "string" },
        enabled: { type: "boolean", default: true },
        alias: { type: "string" },
      },
      required: ["replace", "enabled"],
    };
    expect(prepareFields(schema, original)).toEqual({
      ...original,
      replace: "",
    });
    expect(original).not.toHaveProperty("replace");
    expect(
      prepareFields(schema, { ...original, enabled: false, replace: "b" })
    ).toEqual({ ...original, enabled: false, replace: "b" });
  });
  it("accepts only complete records when opening raw JSON in fields mode", () => {
    expect(parseFields("")).toEqual({});
    for (const invalid of ["[3]", "null", "true", "1", '{"input":'])
      expect(parseFields(invalid)).toBeNull();
    expect(parseFields('{"input":"doc","unknown":false}')).toEqual({
      input: "doc",
      unknown: false,
    });
  });
  it("keeps precision in fractional controls and whole steps for counts", () => {
    expect(
      numericStep({ type: "number", minimum: 0.3, maximum: 3, default: 1.75 })
    ).toBe(0.01);
    expect(numericStep({ type: "number", minimum: 0, maximum: 1 })).toBe(0.01);
    expect(numericStep({ type: "integer", minimum: 0, maximum: 1 })).toBe(1);
    expect(numericStep({ type: "number", minimum: 1, maximum: 100 })).toBe(1);
  });
  it("resolves a single recursive definition without expanding its entire subtree", () => {
    const child = { $ref: "#/$defs/node" };
    const definition: SchemaField = {
      type: "object",
      properties: {
        text: { type: "string" },
        children: { type: "array", items: child, default: [] },
      },
      required: ["text", "children"],
    };
    const resolved = resolveField(
      { ...child, title: "Root" },
      { node: definition }
    );
    expect(resolved.title).toBe("Root");
    expect(newItem(resolved)).toEqual({ text: "" });
    expect(newItem({ type: "number", minimum: 2 })).toBe(2);
    expect(newItem({ type: "string", enum: ["foo", "bar"] })).toBe("foo");
  });
  it("formats technical names consistently without changing custom titles", () => {
    expect(fieldName("ssid", { title: "Ssid" })).toBe("SSID");
    expect(fieldName("websiteUrl", {})).toBe("Website URL");
    expect(fieldName("myFlag", { title: "My choice" })).toBe("My choice");
  });
});
