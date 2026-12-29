import { findNodeAtLocation, type Node as JsonNode } from "jsonc-parser";
import { parseSourceTree } from "./parse-source-tree";
import { sourcePosition } from "../../core/errors";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input1: z.string().describe("JSON data to validate"),
  input2: z.string().describe("JSON Schema to validate against"),
});

const locationSchema = z.object({
  line: z.number(),
  column: z.number(),
  pointer: z.string(),
});
const outputSchema = z.object({
  original: z.string().describe("Validation result"),
  modified: z.string().describe("Schema used"),
  valid: z.boolean(),
  errors: z.array(
    z.object({
      message: z.string(),
      data: locationSchema,
      schema: locationSchema,
    })
  ),
});

type Path = Array<string | number>;
type Problem = { message: string; data: Path; schema: Path };
const maxProblems = 50;

function locate(
  source: string,
  root: JsonNode,
  path: Path
): z.infer<typeof locationSchema> {
  const node = findNodeAtLocation(root, path);
  if (!node) throw new Error("Could not locate the validation error");
  const pointer = path
    .map(
      (part) => "/" + String(part).replaceAll("~", "~0").replaceAll("/", "~1")
    )
    .join("");
  return { pointer, ...sourcePosition(source, node.offset) };
}

function validateValue(
  value: unknown,
  schema: Record<string, unknown> | boolean,
  path: Path,
  schemaPath: Path,
  problems: Problem[]
): void {
  if (problems.length >= maxProblems) return;
  function report(
    keyword: string,
    message: string,
    data = path,
    index?: number
  ): void {
    if (problems.length >= maxProblems) return;
    const rule = [...schemaPath, keyword];
    if (index !== undefined) rule.push(index);
    problems.push({ message, data, schema: rule });
  }
  if (typeof schema === "boolean") {
    if (!schema)
      problems.push({
        message: "value is disallowed by this schema",
        data: path,
        schema: schemaPath,
      });
    return;
  }
  if (!schema || typeof schema !== "object" || Array.isArray(schema))
    throw new Error("Expected an object for each schema rule");
  const type = schema.type as string | undefined;

  if (schema.enum) {
    if (!Array.isArray(schema.enum) || !schema.enum.includes(value)) {
      report("enum", `value must be one of ${JSON.stringify(schema.enum)}`);
    }
  }

  if (schema.const !== undefined) {
    if (value !== schema.const) {
      report("const", `value must be ${JSON.stringify(schema.const)}`);
    }
  }

  if (type) {
    const actualType =
      value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    const validTypes = Array.isArray(type) ? type : [type];

    const typeValid = validTypes.some((t) => {
      if (t === "integer")
        return typeof value === "number" && Number.isInteger(value);
      return actualType === t;
    });

    if (!typeValid) {
      report("type", `expected type "${type}" but got "${actualType}"`);
      return;
    }
  }

  if (typeof value === "string") {
    const length = Array.from(value).length;
    if (
      schema.minLength !== undefined &&
      length < (schema.minLength as number)
    ) {
      report(
        "minLength",
        `string length ${length} is less than minimum ${schema.minLength as number}`
      );
    }
    if (
      schema.maxLength !== undefined &&
      length > (schema.maxLength as number)
    ) {
      report(
        "maxLength",
        `string length ${length} exceeds maximum ${schema.maxLength as number}`
      );
    }
    if (schema.pattern) {
      try {
        if (!new RegExp(schema.pattern as string).test(value)) {
          report(
            "pattern",
            `string does not match pattern "${schema.pattern as string}"`
          );
        }
      } catch {
        report("pattern", "schema contains an invalid regular expression");
      }
    }
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < (schema.minimum as number)) {
      report(
        "minimum",
        `${value} is less than minimum ${schema.minimum as number}`
      );
    }
    if (schema.maximum !== undefined && value > (schema.maximum as number)) {
      report("maximum", `${value} exceeds maximum ${schema.maximum as number}`);
    }
    if (
      schema.exclusiveMinimum !== undefined &&
      value <= (schema.exclusiveMinimum as number)
    ) {
      report(
        "exclusiveMinimum",
        `${value} must be greater than ${schema.exclusiveMinimum as number}`
      );
    }
    if (
      schema.exclusiveMaximum !== undefined &&
      value >= (schema.exclusiveMaximum as number)
    ) {
      report(
        "exclusiveMaximum",
        `${value} must be less than ${schema.exclusiveMaximum as number}`
      );
    }
    if (
      schema.multipleOf !== undefined &&
      value % (schema.multipleOf as number) !== 0
    ) {
      report(
        "multipleOf",
        `${value} is not a multiple of ${schema.multipleOf as number}`
      );
    }
  }

  if (Array.isArray(value)) {
    if (
      schema.minItems !== undefined &&
      value.length < (schema.minItems as number)
    ) {
      report(
        "minItems",
        `array has ${value.length} items, minimum is ${schema.minItems as number}`
      );
    }
    if (
      schema.maxItems !== undefined &&
      value.length > (schema.maxItems as number)
    ) {
      report(
        "maxItems",
        `array has ${value.length} items, maximum is ${schema.maxItems as number}`
      );
    }
    if (
      typeof schema.items === "boolean" ||
      (schema.items &&
        typeof schema.items === "object" &&
        !Array.isArray(schema.items))
    ) {
      for (let i = 0; i < value.length && problems.length < maxProblems; i++) {
        validateValue(
          value[i],
          schema.items as Record<string, unknown>,
          [...path, i],
          [...schemaPath, "items"],
          problems
        );
      }
    }
  }

  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const properties = schema.properties as
      | Record<string, Record<string, unknown>>
      | undefined;
    if (Array.isArray(schema.required)) {
      for (const [index, key] of schema.required.entries()) {
        if (problems.length >= maxProblems) break;
        if (typeof key === "string" && !Object.hasOwn(value, key)) {
          // A missing field has no token. Point at the object that needs it.
          report(
            "required",
            `missing required property ${JSON.stringify(key)}`,
            path,
            index
          );
        }
      }
    }
    const patterns = Object.entries(
      (schema.patternProperties ?? {}) as Record<
        string,
        Record<string, unknown> | boolean
      >
    ).map(([name, rule]) => ({ name, rule, pattern: new RegExp(name, "u") }));
    for (const [key, val] of Object.entries(value)) {
      if (problems.length >= maxProblems) break;
      let covered = false;
      if (properties && Object.hasOwn(properties, key)) {
        covered = true;
        validateValue(
          val,
          properties[key]!,
          [...path, key],
          [...schemaPath, "properties", key],
          problems
        );
      }
      for (const { name, rule, pattern } of patterns) {
        if (!pattern.test(key)) continue;
        covered = true;
        validateValue(
          val,
          rule,
          [...path, key],
          [...schemaPath, "patternProperties", name],
          problems
        );
      }
      if (!covered && schema.additionalProperties === false) {
        report(
          "additionalProperties",
          `additional property ${JSON.stringify(key)} is not allowed`,
          [...path, key]
        );
      }
    }
  }
}

function documentTree(text: string, label: string): JsonNode {
  try {
    const root = parseSourceTree(text, 100_000);
    // A duplicate property is ambiguous for JSON Pointer and JSON.parse
    // would keep only the final occurrence. Reject it before showing a link.
    function check(node: JsonNode): void {
      if (node.type === "object") {
        const keys = new Set<string>();
        for (const property of node.children ?? []) {
          const key = property.children![0]!.value as string;
          if (keys.has(key))
            throw new Error(`Duplicate property ${JSON.stringify(key)}`);
          keys.add(key);
        }
      }
      for (const child of node.children ?? []) check(child);
    }
    check(root);
    return root;
  } catch (error) {
    throw new Error(
      `Invalid ${label}: ${error instanceof Error ? error.message : "Parse error"}`
    );
  }
}

function execute({
  input1,
  input2,
}: z.infer<typeof inputSchema>): z.infer<typeof outputSchema> {
  if (!input1.trim()) throw new Error("JSON data cannot be empty");
  if (!input2.trim()) throw new Error("JSON Schema cannot be empty");
  const dataRoot = documentTree(input1, "JSON data");
  const schemaRoot = documentTree(input2, "JSON Schema");

  const problems: Problem[] = [];
  validateValue(
    JSON.parse(input1),
    JSON.parse(input2) as Record<string, unknown> | boolean,
    [],
    [],
    problems
  );
  const errors = problems.map((problem) => ({
    message: problem.message,
    data: locate(input1, dataRoot, problem.data),
    schema: locate(input2, schemaRoot, problem.schema),
  }));
  const valid = errors.length === 0;
  const heading =
    errors.length === maxProblems
      ? "Showing the first 50 errors"
      : `${errors.length} validation error(s) found`;
  const original = valid
    ? "VALID\n\nThe JSON data is valid against the provided schema."
    : `INVALID\n\n${heading}:\n\n${errors.map(({ message, data }, i) => `${i + 1}. ${data.pointer || "(root)"}: ${message}`).join("\n")}`;
  return { original, modified: input2, valid, errors };
}

export const jsonSchemaValidatorTool = defineTool({
  meta: {
    id: "json/json-schema-validator-tool",
    name: "Validate JSON Data Against a Schema",
    description:
      "Check JSON data against common schema rules for types, required fields, string patterns and numeric limits.",
    category: "json",
    subgroup: "JSON Schema",
    tier: ToolTier.CLIENT,
    keywords: [
      "json",
      "schema",
      "validate",
      "check",
      "verify",
      "json schema validator",
      "json data validator",
    ],
    ui: {
      inputLanguage: "json",
      outputLanguage: "json",
      downloadFormat: "json",
    },
    examples: [
      {
        title: "Valid User Data",
        description:
          "Validate a user object against a schema with type constraints",
        input: {
          input1: '{"name": "Alice", "age": 30}',
          input2:
            '{"type": "object", "properties": {"name": {"type": "string"}, "age": {"type": "integer", "minimum": 0}}, "required": ["name"]}',
        },
        output:
          '{\n  "original": "VALID\\n\\nThe JSON data is valid against the provided schema.",\n  "modified": "{\\"type\\": \\"object\\", \\"properties\\": {\\"name\\": {\\"type\\": \\"string\\"}, \\"age\\": {\\"type\\": \\"integer\\", \\"minimum\\": 0}}, \\"required\\": [\\"name\\"]}",\n  "valid": true,\n  "errors": []\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
