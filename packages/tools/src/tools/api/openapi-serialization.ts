import { Document, parseDocument, Scalar, visit, type ScalarTag } from "yaml";
import type { Node } from "jsonc-parser";
import { parseSourceTree } from "../json/parse-source-tree";
import { createToolError } from "../../core/errors";
import { YAML_PARSE_ERROR } from "../../core/error-codes";

// Keep the source spelling of numbers instead of passing API examples through
// a JavaScript Number, which would round large IDs and long decimal examples.
class NumberLiteral {
  constructor(readonly text: string) {}
}

const numericTag: ScalarTag = {
  tag: "tag:yaml.org,2002:float",
  default: true,
  identify: (value) => value instanceof NumberLiteral,
  resolve: (text) => new NumberLiteral(text),
  stringify: (node) => (node.value as NumberLiteral).text,
};

function jsonNumber(source: string): string {
  if (/^0(?:x[\da-f]+|o[0-7]+)$/i.test(source))
    return BigInt(source).toString();
  const decimal = /^([+-]?)(\d*)(?:\.(\d*))?([eE][+-]?\d+)?$/.exec(source);
  if (!decimal || (!decimal[2] && !decimal[3])) {
    throw new Error(`YAML number ${source} has no JSON representation.`);
  }
  const [, sign, whole, fraction, exp] = decimal;
  const integer = whole?.replace(/^0+(?=\d)/, "") || "0";
  return (
    (sign === "-" ? "-" : "") +
    integer +
    (fraction ? "." + fraction : "") +
    (exp ?? "")
  );
}

const maxOutputLength = 16 * 1024 * 1024;

function writeJson(root: unknown): string {
  const parts: string[] = [];
  const ancestors = new Set<unknown>();
  let length = 0;
  function write(part: string): void {
    length += part.length;
    if (length > maxOutputLength)
      throw new Error(
        "Expanded JSON exceeds the 16,777,216-character output limit."
      );
    parts.push(part);
  }
  function render(value: unknown, depth: number): void {
    if (depth > 128)
      throw new Error("OpenAPI documents support up to 128 nested levels.");
    if (value instanceof NumberLiteral) {
      write(value.text);
    } else if (value instanceof Map || Array.isArray(value)) {
      if (ancestors.has(value))
        throw new Error("A cyclic YAML alias cannot be represented in JSON.");
      ancestors.add(value);
      const map = value instanceof Map;
      write(map ? "{" : "[");
      let count = 0;
      for (const [key, child] of value.entries()) {
        write((count++ ? ",\n" : "\n") + "  ".repeat(depth + 1));
        if (map) {
          if (typeof key !== "string")
            throw new Error("JSON object keys must be strings.");
          write(JSON.stringify(key) + ": ");
        }
        render(child, depth + 1);
      }
      if (count) write("\n" + "  ".repeat(depth));
      write(map ? "}" : "]");
      ancestors.delete(value);
    } else if (
      value === null ||
      typeof value === "string" ||
      typeof value === "boolean"
    ) {
      write(JSON.stringify(value));
    } else {
      throw new Error("This YAML value has no JSON representation.");
    }
  }
  render(root, 0);
  return parts.join("");
}

export function openapiYamlToJson(source: string): string {
  const doc = parseDocument(source, {
    schema: "core",
    stringKeys: true,
    intAsBigInt: true,
    merge: true,
    resolveKnownTags: false,
  });
  const issue = doc.errors[0] ?? doc.warnings[0];
  if (issue) {
    throw createToolError({
      code: YAML_PARSE_ERROR,
      message: issue.message,
      ...(issue.linePos && {
        line: issue.linePos[0].line,
        column: issue.linePos[0].col,
      }),
    });
  }
  if (doc.directives?.yaml.version !== "1.2")
    throw new Error("Use YAML 1.2 for an OpenAPI document.");
  if (!doc.contents) throw new Error("Enter a YAML or JSON document.");
  visit(doc, {
    Scalar(_, node) {
      if (typeof node.value === "number" || typeof node.value === "bigint") {
        node.value = new NumberLiteral(jsonNumber(node.source!));
      }
    },
  });
  // Keep dictionary keys as data, including "__proto__". The library bounds
  // alias expansion and implements YAML merge precedence before serialization.
  return writeJson(doc.toJS({ mapAsMap: true, maxAliasCount: 1000 }));
}

export function openapiJsonToYaml(source: string): string {
  const root = parseSourceTree(source);
  function read(node: Node, depth: number): unknown {
    if (depth > 128)
      throw new Error("OpenAPI documents support up to 128 nested levels.");
    if (node.type === "number")
      return new NumberLiteral(
        source.slice(node.offset, node.offset + node.length)
      );
    if (node.type === "array")
      return (node.children ?? []).map((child) => read(child, depth + 1));
    if (node.type !== "object") return node.value;
    const fields = new Map<string, unknown>();
    for (const property of node.children ?? []) {
      const [key, value] = property.children!;
      const name = key!.value as string;
      if (fields.has(name))
        throw new Error(
          `Duplicate JSON key ${JSON.stringify(name)} cannot be represented in a YAML mapping.`
        );
      fields.set(name, read(value!, depth + 1));
    }
    return fields;
  }

  const doc = new Document(read(root, 0), {
    customTags: [numericTag],
    compat: "yaml-1.1",
  });
  // C1 controls are forbidden as literal YAML; NEL and Unicode separators
  // can become line breaks in YAML 1.1 readers. Escape them inside quotes.
  const needsEscape = /[\u007f-\u009f\u2028\u2029\ufffe\uffff]/u;
  visit(doc, {
    Scalar(key, node) {
      if (typeof node.value !== "string") return;
      if (
        needsEscape.test(node.value) ||
        node.value.includes("\t") ||
        (key === "key" && node.value === "<<")
      ) {
        node.type = Scalar.QUOTE_DOUBLE;
      }
    },
  });
  return doc
    .toString({ lineWidth: 0, doubleQuotedAsJSON: true })
    .replace(
      new RegExp(needsEscape, "gu"),
      (char) => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0")
    );
}
