import { describe, expect, it } from "vitest";
import {
  checkOpenapiReferences,
  pointer,
} from "../../../src/tools/api/openapi-references";

function inspect(spec: Record<string, unknown>): {
  errors: string[];
  seen: string[];
} {
  const errors: string[] = [];
  const seen: string[] = [];
  checkOpenapiReferences(
    spec,
    (path, message) => errors.push(pointer(path) + ": " + message),
    () => {},
    (kind, _value, path) => seen.push(kind + " " + pointer(path))
  );
  return { errors, seen };
}

const ref = (target: string): { $ref: string } => ({ $ref: target });

describe("OpenAPI local reference targets", () => {
  it.each([
    ["#/info/title", "Demo"],
    ["#/components/schemas/Pet", { type: "object", properties: {} }],
    ["#/x-response", null],
    ["#/x-response", []],
    ["#/x-response", true],
    ["#/x-response", { type: "string", description: "A schema" }],
  ])(
    "reports an incompatible response target at the original reference %s",
    (target, value) => {
      const { errors } = inspect({
        openapi: "3.1.1",
        info: { title: "Demo" },
        paths: {
          "/pets": { get: { responses: { "200": ref(String(target)) } } },
        },
        components: { schemas: { Pet: value } },
        "x-response": value,
      });
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(
        /#\/paths\/~1pets\/get\/responses\/200\/\$ref: .*compatible response/
      );
    }
  );

  it("accepts compatible objects even when located in another component namespace", () => {
    const { errors } = inspect({
      openapi: "3.1.1",
      components: {
        schemas: { Empty: {}, Shared: { description: "Reusable" } },
        responses: { OK: ref("#/components/schemas/Shared") },
      },
      paths: { "/pets": ref("#/components/schemas/Empty") },
    });
    expect(errors).toEqual([]);
  });

  it("follows reference chains into extension targets while reporting incompatible leaf types", () => {
    const doc = {
      openapi: "3.0.4",
      components: { responses: { OK: ref("#/x-responses/0") } },
      "x-responses": [ref("#/x-final")],
      "x-final": { description: "Accepted" },
    };
    expect(inspect(doc).errors).toEqual([]);
    expect(inspect({ ...doc, "x-final": { type: "object" } }).errors).toEqual([
      expect.stringContaining("#/x-responses/0/$ref: Reference #/x-final"),
    ]);
  });

  it("inspects callbacks and component paths once and passes invalid scalar children to structural checks", () => {
    const { seen } = inspect({
      openapi: "3.1.1",
      paths: { "/alias": ref("#/components/pathItems/List") },
      components: {
        pathItems: { List: { get: null } },
        callbacks: {
          Notify: {
            "{$request.body#/url}": { post: { responses: { "200": null } } },
          },
          External: { $ref: "external.yaml", summary: "callback override" },
        },
      },
    });
    expect(
      seen.filter(
        (entry) => entry === "operation #/components/pathItems/List/get"
      )
    ).toHaveLength(1);
    expect(seen).toContain(
      "response #/components/callbacks/Notify/{$request.body#~1url}/post/responses/200"
    );
    expect(seen).not.toContain("path #/components/callbacks/External/summary");
  });

  it.each([
    ["2.0", false],
    ["3.0.4", false],
    ["3.1.1", true],
    ["3.2.0", true],
  ])("checks boolean schema targets for %s", (version, allowed) => {
    const schemas = { Root: ref("#/x-leaf") };
    const doc =
      version === "2.0"
        ? { swagger: version, definitions: schemas }
        : { openapi: version, components: { schemas } };
    expect(inspect({ ...doc, "x-leaf": false }).errors.length === 0).toBe(
      allowed
    );
  });

  it("follows recursive schemas and the nearest schema resource without revisiting the same target", () => {
    const doc = {
      openapi: "3.1.0",
      components: {
        schemas: {
          Tree: {
            $id: "https://example.org/tree",
            $defs: { leaf: false },
            properties: { value: ref("#/$defs/leaf"), child: ref("#") },
          },
        },
      },
    };
    expect(inspect(doc).errors).toEqual([]);
  });

  it("reports a cycle made only of response references", () => {
    const { errors } = inspect({
      openapi: "3.1.1",
      components: {
        responses: {
          A: ref("#/components/responses/B"),
          B: ref("#/components/responses/A"),
        },
      },
    });
    expect(errors).toEqual([
      expect.stringContaining("Circular reference chain"),
    ]);
  });
});
