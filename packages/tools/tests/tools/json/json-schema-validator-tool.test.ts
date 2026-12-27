import { describe, it, expect } from "vitest";
import { jsonSchemaValidatorTool } from "../../../src/tools/json/json-schema-validator-tool";
import { executeTool } from "../../../src/core/executor";

describe("jsonSchemaValidatorTool", () => {
  describe("meta", () => {
    it("should have correct metadata", () => {
      expect(jsonSchemaValidatorTool.meta.id).toBe(
        "json/json-schema-validator-tool"
      );
      expect(jsonSchemaValidatorTool.meta.category).toBe("json");
    });
  });

  describe("execute", () => {
    it("should validate valid data", async () => {
      const data = '{"name": "John", "age": 30}';
      const schema = JSON.stringify({
        type: "object",
        properties: { name: { type: "string" }, age: { type: "integer" } },
        required: ["name"],
      });
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: data,
        input2: schema,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const data = result.data as Record<string, unknown>;
        expect(data.original).toContain("VALID");
      }
    });

    it("should detect type mismatch", async () => {
      const data = '{"name": 123}';
      const schema = JSON.stringify({
        type: "object",
        properties: { name: { type: "string" } },
      });
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: data,
        input2: schema,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const resData = result.data as Record<string, unknown>;
        expect(resData.original).toContain("INVALID");
        expect(resData.original).toContain('expected type "string"');
      }
    });

    it("should detect missing required property", async () => {
      const data = '{"age": 30}';
      const schema = JSON.stringify({
        type: "object",
        properties: { name: { type: "string" } },
        required: ["name"],
      });
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: data,
        input2: schema,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const resData = result.data as Record<string, unknown>;
        expect(resData.original).toContain("missing required property");
      }
    });

    it("should validate string constraints", async () => {
      const data = '{"name": "ab"}';
      const schema = JSON.stringify({
        type: "object",
        properties: { name: { type: "string", minLength: 3 } },
      });
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: data,
        input2: schema,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const resData = result.data as Record<string, unknown>;
        expect(resData.original).toContain("less than minimum");
      }
    });

    it("should validate number constraints", async () => {
      const data = '{"age": 200}';
      const schema = JSON.stringify({
        type: "object",
        properties: { age: { type: "integer", maximum: 150 } },
      });
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: data,
        input2: schema,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const resData = result.data as Record<string, unknown>;
        expect(resData.original).toContain("exceeds maximum");
      }
    });

    it("should validate array constraints", async () => {
      const data = '{"items": [1, 2]}';
      const schema = JSON.stringify({
        type: "object",
        properties: { items: { type: "array", minItems: 3 } },
      });
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: data,
        input2: schema,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const resData = result.data as Record<string, unknown>;
        expect(resData.original).toContain("minimum is 3");
      }
    });

    it("should validate enum values", async () => {
      const data = '{"status": "unknown"}';
      const schema = JSON.stringify({
        type: "object",
        properties: { status: { enum: ["active", "inactive"] } },
      });
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: data,
        input2: schema,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const resData = result.data as Record<string, unknown>;
        expect(resData.original).toContain("must be one of");
      }
    });

    it("should reject empty data", async () => {
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: "",
        input2: '{"type": "object"}',
      });
      expect(result.success).toBe(false);
    });

    it("should reject invalid JSON data", async () => {
      const result = await executeTool(jsonSchemaValidatorTool, {
        input1: "bad",
        input2: '{"type": "object"}',
      });
      expect(result.success).toBe(false);
    });
  });
});

describe("validation links", () => {
  const run = (
    input1: string,
    input2: string
  ): ReturnType<typeof executeTool> =>
    executeTool(jsonSchemaValidatorTool, { input1, input2 });
  it("links repeated values and rules to original positions, including escaped keys and CRLF", async () => {
    const result = await run(
      '\r\n{"again":0,\r\n "a/b~":[2,0]}',
      '{\n "properties":{"a/b~":{"items":{\n  "minimum":1}}}}'
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        valid: false,
        errors: [
          {
            data: { pointer: "/a~1b~0/1", line: 3, column: 12 },
            schema: {
              pointer: "/properties/a~1b~0/items/minimum",
              line: 3,
              column: 13,
            },
          },
        ],
      },
    });
  });
  it("links missing fields to their containing object, unexpected fields to their own value", async () => {
    expect(
      await run(
        '{"x":1}',
        '{"required":["toString"],"additionalProperties":false}'
      )
    ).toMatchObject({
      success: true,
      data: {
        valid: false,
        errors: [
          { data: { pointer: "" }, schema: { pointer: "/required/0" } },
          {
            data: { pointer: "/x" },
            schema: { pointer: "/additionalProperties" },
          },
        ],
      },
    });
  });
  it("counts unicode characters, flags invalid patterns and refuses ambiguous property targets", async () => {
    expect(await run('"🍏"', '{"maxLength":1}')).toMatchObject({
      success: true,
      data: { valid: true, errors: [] },
    });
    expect(await run('"a"', '{"pattern":"["}')).toMatchObject({
      success: true,
      data: { valid: false, errors: [{ schema: { pointer: "/pattern" } }] },
    });
    expect(await run('{"x":1,"x":2}', "{}")).toMatchObject({ success: false });
  });
  it("respects boolean schemas and pattern rules in closed objects", async () => {
    expect(await run('{"x":1}', '{"properties":{"x":true}}')).toMatchObject({
      data: { valid: true },
    });
    expect(await run("[]", "false")).toMatchObject({
      data: { valid: false, errors: [{ schema: { pointer: "" } }] },
    });
    expect(await run("[1]", '{"items":false}')).toMatchObject({
      data: { valid: false, errors: [{ schema: { pointer: "/items" } }] },
    });
    const schema =
      '{"patternProperties":{"^x":{"type":"number"}},"additionalProperties":false}';
    expect(await run('{"x1":1}', schema)).toMatchObject({
      data: { valid: true },
    });
    expect(await run('{"x1":false}', schema)).toMatchObject({
      data: {
        valid: false,
        errors: [{ schema: { pointer: "/patternProperties/^x/type" } }],
      },
    });
  });
  it("bounds the number of clickable results", async () => {
    const result = await run(
      JSON.stringify(Array(100).fill(0)),
      '{"items":{"type":"string"}}'
    );
    expect(result).toMatchObject({
      success: true,
      data: { original: expect.stringContaining("first 50") as string },
    });
  });
});
