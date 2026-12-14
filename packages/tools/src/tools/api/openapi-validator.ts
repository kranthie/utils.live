import { findNodeAtLocation, parseTree, type Node } from "jsonc-parser";
import { sourcePosition } from "../../core/errors";
import {
  checkOpenapiReferences,
  isObject,
  pointer,
} from "./openapi-references";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("OpenAPI or Swagger document in JSON or YAML"),
});

const outputSchema = z.object({
  valid: z.boolean().describe("Whether the spec is valid"),
  version: z.string().optional().describe("Detected OpenAPI/Swagger version"),
  errors: z.array(z.string()).describe("Validation errors"),
  warnings: z.array(z.string()).describe("Validation warnings"),
  sourceDiagnostics: z
    .array(
      z.object({ message: z.string(), line: z.number(), column: z.number() })
    )
    .optional(),
  stats: z
    .object({
      paths: z.number(),
      operations: z.number(),
      schemas: z.number(),
      parameters: z.number(),
    })
    .describe("Spec statistics"),
});

type Input = z.infer<typeof inputSchema>;
export type OpenapiValidationReport = z.infer<typeof outputSchema>;

async function execute(input: Input): Promise<OpenapiValidationReport> {
  if (!input.input.trim()) {
    throw new Error("Input cannot be empty");
  }

  const stats = { paths: 0, operations: 0, schemas: 0, parameters: 0 };
  const warnings: string[] = [];
  const errors: string[] = [];
  let document: unknown;
  let isJson = false;
  try {
    // Validate both input formats with the same rules as the converter.
    const { openapiYamlToJson } = await import("./openapi-serialization");
    document = JSON.parse(openapiYamlToJson(input.input));
    if (input.input.trimStart().startsWith("{")) {
      try {
        JSON.parse(input.input);
        isJson = true;
      } catch {
        /* YAML flow mapping */
      }
    }
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : "Unable to read document";
    const detail = `Invalid JSON or YAML: ${message}`;
    const location =
      isObject(cause) &&
      typeof cause.line === "number" &&
      typeof cause.column === "number" &&
      cause.line > 0 &&
      cause.column > 0
        ? [{ message: detail, line: cause.line, column: cause.column }]
        : undefined;
    return {
      valid: false,
      errors: [detail],
      warnings,
      stats,
      ...(location ? { sourceDiagnostics: location } : {}),
    };
  }
  if (!isObject(document)) {
    return {
      valid: false,
      errors: ["Expected an OpenAPI object at the document root"],
      warnings,
      stats,
    };
  }
  const spec = document;
  const diagnostics: NonNullable<OpenapiValidationReport["sourceDiagnostics"]> =
    [];
  let tree: Node | undefined;
  function error(path: (string | number)[], detail: string): void {
    const message = path.length ? `${pointer(path)} — ${detail}` : detail;
    errors.push(message);
    if (isJson && diagnostics.length < 20) {
      tree ??= parseTree(input.input);
      const node = tree && findNodeAtLocation(tree, path);
      if (node)
        diagnostics.push({
          message,
          ...sourcePosition(input.input, node.offset),
        });
    }
  }
  const swagger = spec.swagger === "2.0";
  const version =
    typeof spec.openapi === "string"
      ? spec.openapi
      : swagger
        ? "Swagger 2.0"
        : undefined;
  const modern =
    typeof spec.openapi === "string" && /^3\.[12]\.\d+$/.test(spec.openapi);
  const extended =
    typeof spec.openapi === "string" && /^3\.2\./.test(spec.openapi);
  if (spec.openapi !== undefined && spec.swagger !== undefined)
    error([], "Use one version field, 'openapi' or 'swagger'");
  if (
    !swagger &&
    !modern &&
    !(typeof spec.openapi === "string" && /^3\.0\.\d+$/.test(spec.openapi))
  ) {
    error(
      [],
      "Expected an 'openapi' version in 3.0, 3.1 or 3.2, or 'swagger' set to the string '2.0'"
    );
  }
  if (!isObject(spec.info)) error([], "Missing or invalid 'info' object");
  else {
    for (const key of ["title", "version"]) {
      if (typeof spec.info[key] !== "string" || !spec.info[key].trim())
        error(["info"], `Expected a nonempty string for info.${key}`);
    }
    if (!spec.info.description)
      warnings.push("Missing recommended 'info.description'");
    if (!spec.info.contact) warnings.push("Missing recommended 'info.contact'");
  }

  const methods = new Set([
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "head",
    "options",
  ]);
  if (!swagger) methods.add("trace");
  if (extended) methods.add("query");

  type Path = (string | number)[];
  function checkOperation(value: unknown, path: Path): void {
    if (!isObject(value)) return error(path, "Operation must be an object");
    const topLevel =
      (path[0] === "paths" || path[0] === "webhooks") &&
      (path.length === 3 ||
        (path.length === 4 && path[2] === "additionalOperations"));
    if (topLevel) stats.operations++;
    const label = topLevel
      ? `${String(path.at(-1)).toUpperCase()} ${path[1]}`
      : pointer(path);
    if (!value.operationId) warnings.push(`Missing 'operationId' in ${label}`);
    if (modern && value.responses === undefined) return;
    if (!isObject(value.responses))
      return error(path, `Expected a responses object in ${label}`);
    const codes = Object.keys(value.responses).filter(
      (code) => !code.startsWith("x-")
    );
    if (!codes.length)
      error([...path, "responses"], "Define at least one response");
    for (const code of codes) {
      if (
        code !== "default" &&
        !(/^[1-5]\d{2}$/.test(code) || (!swagger && /^[1-5]XX$/.test(code)))
      ) {
        error([...path, "responses", code], `Invalid response code ${code}`);
      }
    }
  }
  function checkPathItem(item: unknown, path: Path): void {
    if (path[0] === "paths" && path.length === 2) {
      stats.paths++;
      if (!String(path[1]).startsWith("/"))
        error(path, `Path '${path[1]}' must start with '/'`);
    }
    if (!isObject(item)) return error(path, "Path item must be an object");
    for (const [method, value] of Object.entries(item)) {
      if (
        methods.has(method) ||
        method.startsWith("x-") ||
        method === "$ref" ||
        method === "parameters"
      )
        continue;
      if (!swagger && ["summary", "description", "servers"].includes(method))
        continue;
      const location = [...path, method];
      if (extended && method === "additionalOperations") {
        if (!isObject(value))
          error(location, "additionalOperations must be an object");
        else
          for (const verb of Object.keys(value)) {
            if (methods.has(verb.toLowerCase()))
              error(
                [...location, verb],
                "Use the corresponding fixed HTTP method field"
              );
          }
      } else error(location, `Unknown path item field '${method}'`);
    }
  }
  if (spec.paths !== undefined && !isObject(spec.paths))
    error(["paths"], "paths must be an object");
  if (spec.paths === undefined && !modern)
    error([], "Missing required 'paths' object");
  if (
    modern &&
    spec.paths === undefined &&
    spec.components === undefined &&
    spec.webhooks === undefined
  )
    error([], "Expected paths, components or webhooks");
  if (modern && spec.webhooks !== undefined && !isObject(spec.webhooks))
    error(["webhooks"], "webhooks must be an object");
  if (spec.components !== undefined && !isObject(spec.components))
    error(["components"], "components must be an object");
  const catalog = isObject(spec.components) ? spec.components : {};
  const schemas = swagger ? spec.definitions : catalog.schemas;
  const parameters = swagger ? spec.parameters : catalog.parameters;
  if (isObject(schemas)) stats.schemas = Object.keys(schemas).length;
  if (isObject(parameters)) stats.parameters = Object.keys(parameters).length;
  if (!swagger && version && !spec.servers)
    warnings.push("Missing 'servers' array (recommended for OpenAPI 3.x)");
  checkOpenapiReferences(
    spec,
    error,
    (path, message) => warnings.push(`${pointer(path)} — ${message}`),
    (kind, value, path) => {
      if (kind === "path") checkPathItem(value, path);
      if (kind === "operation") checkOperation(value, path);
      if (kind === "response") {
        if (!isObject(value))
          error(path, "Response must be an object or a reference");
        else if (
          !Object.hasOwn(value, "$ref") &&
          (!extended || value.description !== undefined) &&
          typeof value.description !== "string"
        )
          error(path, "Response needs a string description");
      }
    }
  );
  return {
    valid: !errors.length,
    version,
    errors,
    warnings,
    stats,
    ...(diagnostics.length ? { sourceDiagnostics: diagnostics } : {}),
  };
}

export const openapiValidator = defineTool({
  meta: {
    id: "api/openapi-validator",
    name: "OpenAPI Validator",
    description:
      "Check JSON or YAML OpenAPI contracts for document, operation and response structure and unresolved local JSON Pointers. Review warnings for external references and jump to the original error in JSON.",
    category: "api",
    subgroup: "OpenAPI",
    ui: {
      inputLanguage: "yaml",
      outputLanguage: "json",
      downloadFormat: "json",
      acceptedFileTypes: [
        ".json",
        ".yaml",
        ".yml",
        "application/json",
        "application/yaml",
        "text/yaml",
        "text/plain",
      ],
    },
    tier: ToolTier.CLIENT,
    keywords: [
      "openapi",
      "swagger",
      "validate",
      "check",
      "lint",
      "api",
      "errors",
      "spec",
    ],
    examples: [
      {
        title: "Validate Pet Store Spec",
        description: "Check an OpenAPI 3.0 spec for errors and warnings",
        input:
          '{"openapi":"3.0.3","info":{"title":"Pet Store","version":"1.0.0"},"paths":{"/pets":{"get":{"summary":"List pets","responses":{"200":{"description":"OK"}}}}}}',
        output:
          '{\n  "valid": true,\n  "version": "3.0.3",\n  "errors": [],\n  "warnings": [\n    "Missing recommended \'info.description\'",\n    "Missing recommended \'info.contact\'",\n    "Missing \'operationId\' in GET /pets",\n    "Missing \'servers\' array (recommended for OpenAPI 3.x)"\n  ],\n  "stats": {\n    "paths": 1,\n    "operations": 1,\n    "schemas": 0,\n    "parameters": 0\n  }\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
