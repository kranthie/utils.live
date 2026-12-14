import { describe, it, expect } from "vitest";
import {
  openapiValidator,
  type OpenapiValidationReport,
} from "../../../src/tools/api/openapi-validator";
import { executeTool } from "../../../src/core/executor";

describe("OpenAPI Validator Tool", () => {
  it("should validate a valid OpenAPI spec", async () => {
    const spec = JSON.stringify({
      openapi: "3.0.0",
      info: { title: "Test", version: "1.0.0" },
      paths: {},
    });
    const result = await executeTool(openapiValidator, { input: spec });
    expect(result.success).toBe(true);
    if (result.success) {
      expect((result.data as Record<string, unknown>).valid).toBe(true);
      expect((result.data as Record<string, unknown>).errors).toHaveLength(0);
    }
  });

  it("should detect missing required fields", async () => {
    const spec = JSON.stringify({ openapi: "3.0.0" });
    const result = await executeTool(openapiValidator, { input: spec });
    expect(result.success).toBe(true);
    if (result.success) {
      expect((result.data as Record<string, unknown>).valid).toBe(false);
      expect(
        ((result.data as Record<string, unknown>).errors as string[]).join(" ")
      ).toContain("info");
    }
  });

  it("should detect missing openapi version", async () => {
    const spec = JSON.stringify({
      info: { title: "Test", version: "1.0.0" },
      paths: {},
    });
    const result = await executeTool(openapiValidator, { input: spec });
    expect(result.success).toBe(true);
    if (result.success) {
      expect((result.data as Record<string, unknown>).valid).toBe(false);
      expect(
        ((result.data as Record<string, unknown>).errors as string[]).join(" ")
      ).toContain("openapi");
    }
  });

  it("should handle invalid JSON", async () => {
    const result = await executeTool(openapiValidator, { input: "{invalid" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect((result.data as Record<string, unknown>).valid).toBe(false);
      expect(
        ((result.data as Record<string, unknown>).errors as string[]).join(" ")
      ).toContain("Invalid JSON");
    }
  });

  it("should have correct metadata", () => {
    expect(openapiValidator.meta.id).toBe("api/openapi-validator");
  });
});

const base = { openapi: "3.0.3", info: { title: "Inventory", version: "1" } };
async function inspect(document: unknown): Promise<OpenapiValidationReport> {
  const result = await executeTool<OpenapiValidationReport>(openapiValidator, {
    input:
      typeof document === "string"
        ? document
        : JSON.stringify(document, null, 2),
  });
  if (!result.success) throw new Error(result.error.message);
  return result.data;
}

it("finds missing local response references and locates the right JSON token", async () => {
  const ref = "#/components/responses/Missing";
  const source = JSON.stringify(
    {
      ...base,
      paths: { "/items": { get: { responses: { "200": { $ref: ref } } } } },
    },
    null,
    2
  );
  const report = await inspect(source);
  expect(report.valid).toBe(false);
  expect(report.errors[0]).toContain("#/paths/~1items/get/responses/200/$ref");
  const location = report.sourceDiagnostics![0]!;
  expect(
    source.split("\n")[location.line - 1]!.slice(location.column - 1)
  ).toBe(JSON.stringify(ref));
});

it("checks actual references without interpreting example data, schema names, or extension payloads as references", async () => {
  const report = await inspect({
    ...base,
    paths: {
      "x-meta": { $ref: "#/ignored" },
      "/items": {
        get: {
          responses: {
            "200": { $ref: "#/components/responses/OK%7E1response~0" },
          },
        },
      },
    },
    components: {
      responses: {
        "OK/response~": {
          description: "OK",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Item" },
              example: { $ref: "#/ignored" },
            },
          },
        },
      },
      schemas: {
        Item: {
          type: "object",
          properties: { $ref: { type: "string" } },
          example: { $ref: "#/ignored" },
        },
      },
    },
  });
  expect(report.errors).toEqual([]);
  expect(report.stats.paths).toBe(1);
});

it("reports non-object operations, exact method spelling, invalid pointers and missing required 3.0 responses", async () => {
  for (const methods of [
    { get: null },
    { get: [] },
    { GET: {} },
    { get: {} },
    { get: { responses: {} } },
    { get: { responses: { "200": { $ref: "#/broken~2" } } } },
  ]) {
    expect(
      (await inspect({ ...base, paths: { "/items": methods } })).valid
    ).toBe(false);
  }
  for (const root of ["null", "[]", "42"])
    expect((await inspect(root)).valid).toBe(false);
});

it("checks schema references at their resource root and leaves external references in the warnings", async () => {
  const report = await inspect({
    ...base,
    openapi: "3.1.0",
    components: {
      schemas: {
        Item: {
          $id: "https://example.com/item",
          $defs: { name: { type: "string" } },
          properties: {
            id: { $ref: "#/$defs/name" },
            local: { $ref: "#/$defs/missing" },
            remote: { $ref: "elsewhere.yaml#/X" },
            anchor: { $ref: "#example" },
          },
        },
      },
    },
  });
  expect(report.errors).toHaveLength(1);
  expect(report.errors[0]).toContain("#/$defs/missing");
  expect(report.warnings.join("\n")).toContain("External");
  expect(report.warnings.join("\n")).toContain("anchor");
});

it("accepts Swagger 2 and current OpenAPI document shapes, including YAML", async () => {
  const yaml =
    "openapi: 3.1.1\ninfo:\n  title: Webhooks\n  version: '1'\nwebhooks:\n  updated:\n    post:\n      operationId: event\n";
  expect((await inspect(yaml)).valid).toBe(true);
  expect(
    (
      await inspect({
        swagger: "2.0",
        info: base.info,
        paths: {},
        definitions: { Item: { type: "string" } },
      })
    ).stats.schemas
  ).toBe(1);
  expect(
    (
      await inspect({
        ...base,
        openapi: "3.2.0",
        paths: {
          "/items": { additionalOperations: { COPY: { operationId: "copy" } } },
        },
      })
    ).stats.operations
  ).toBe(1);
});

it("checks reusable path items, callback operations and component responses without inflating route counts", async () => {
  const doc = {
    ...base,
    openapi: "3.1.1",
    paths: { "/items": { $ref: "#/components/pathItems/List" } },
    components: {
      pathItems: { List: { get: null } },
      callbacks: {
        Touched: {
          "{$request.body#/callbackUrl}": {
            post: { responses: { "200": null } },
          },
        },
      },
      responses: { MissingDescription: {} },
    },
  };
  const report = await inspect(doc);
  expect(report.errors.join("\n")).toContain("#/components/pathItems/List/get");
  expect(report.errors.join("\n")).toContain("#/components/callbacks/Touched/");
  expect(report.errors.join("\n")).toContain(
    "#/components/responses/MissingDescription"
  );
  expect(report.stats).toMatchObject({ paths: 1, operations: 0 });
});

it("returns editor coordinates from the YAML parser", async () => {
  const report = await inspect(
    "openapi: 3.1.1\ninfo:\n  title: First\n  title: Second\n"
  );
  expect(report.valid).toBe(false);
  expect(report.sourceDiagnostics?.[0]).toMatchObject({ line: 4, column: 3 });
});
