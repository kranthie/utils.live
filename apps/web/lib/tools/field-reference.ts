import { resolveField, type SchemaField } from "./form-schema";

export interface FieldGuide {
  key: string;
  title?: string;
  type: string;
  description?: string;
  required: boolean;
  initial?: string;
  currentYear?: boolean;
  limits?: {
    kind: "range" | "length" | "items";
    lower?: number;
    upper?: number;
  };
  choices?: string[];
  pattern?: string;
  children?: FieldGuide[];
}

function limits(field: SchemaField): FieldGuide["limits"] {
  const pairs = [
    [
      "range",
      field.minimum === Number.MIN_SAFE_INTEGER ? undefined : field.minimum,
      field.maximum === Number.MAX_SAFE_INTEGER ? undefined : field.maximum,
    ],
    ["length", field.minLength, field.maxLength],
    ["items", field.minItems, field.maxItems],
  ] as const;
  for (const [kind, lower, upper] of pairs) {
    if (lower !== undefined || upper !== undefined)
      return { kind, lower, upper };
  }
}

const privateField =
  /^(password|passphrase|secret|token|apiKey|privateKey|privateKeyPem|secretKey)$/i;

// Display printable strings as entered in a field (especially regular expressions).
// Keep JSON notation for whitespace-only values, control characters and structures.
function literal(value: unknown): string {
  if (
    typeof value === "string" &&
    value.trim() === value &&
    value.length &&
    !/[\r\n\t]/.test(value)
  )
    return value;
  return JSON.stringify(value, (k, v: unknown) =>
    privateField.test(k) ? undefined : v
  );
}

function fieldsOf(
  schema: SchemaField,
  definitions: SchemaField["$defs"],
  ancestors: Set<string>,
  path: string,
  depth: number
): FieldGuide[] {
  if (depth >= 5) return [];
  return Object.entries(schema.properties ?? {}).map(([name, raw]) => {
    const key = path + name;
    const field = resolveField(raw, definitions);
    const next =
      field.type === "array" && field.items
        ? resolveField(field.items, definitions)
        : field;
    const ref = field.$ref ?? next.$ref;
    const children =
      next.properties && (!ref || !ancestors.has(ref))
        ? fieldsOf(
            next,
            definitions,
            ref ? new Set([...ancestors, ref]) : ancestors,
            key + (field.type === "array" ? "[]." : "."),
            depth + 1
          )
        : undefined;
    const type =
      field.type === "array" && next.type && field !== next
        ? String(next.type) + "[]"
        : Array.isArray(field.type)
          ? field.type.join(" | ")
          : (field.type ?? "JSON");
    const hasDefault = field.default !== undefined;
    const concealed = privateField.test(name);
    return {
      key,
      type,
      description: field.description,
      title: field.title,
      required: !hasDefault && schema.required?.includes(name) === true,
      initial: hasDefault && !concealed ? literal(field.default) : undefined,
      choices: (
        field.enum ??
        (typeof field.additionalProperties === "object"
          ? field.additionalProperties.enum
          : undefined)
      )?.map(literal),
      limits: limits(field),
      pattern: field.pattern,
      children,
    };
  });
}

// From registry definitions only. Never merge in current values or saved choices.
export function fieldGuide(
  schema: SchemaField | undefined,
  id?: string
): FieldGuide[] {
  if (!schema) return [];
  const rows = fieldsOf(schema, schema.$defs, new Set(), "", 0);
  if (id === "datetime/holiday-lookup") {
    const year = rows.find((row) => row.key === "year");
    if (year) {
      year.initial = undefined;
      year.currentYear = true;
    }
  }
  return id === "csv/to-json"
    ? rows.filter((row) => row.key !== "previewStart")
    : rows;
}

// Only present the properties of a returned object when its keys match the
// published report. A converted JSON document can contain arbitrary user keys.
export function outputGuide(
  schema: SchemaField | undefined,
  example: string,
  id?: string
): { summary?: string; rows: FieldGuide[] } {
  const properties = schema?.properties ?? {};
  // Random token generators show a description instead of publishing keys.
  if (id === "jwt/jwt-rs256-generator" || id === "jwt/fernet-encoder")
    return { rows: fieldGuide(schema) };
  if (id === "image/image-diff")
    return { summary: properties.modified?.description, rows: [] };
  if (id === "code/package-json-merger")
    return { summary: properties.original?.description, rows: [] };
  if (example.startsWith("{") && !Object.hasOwn(properties, "output")) {
    try {
      const keys = Object.keys(JSON.parse(example) as object);
      if (keys.length && keys.every((key) => Object.hasOwn(properties, key)))
        return { rows: fieldGuide(schema) };
    } catch {
      // A template or code sample can start with an opening brace.
    }
  }
  const summary =
    ["output", "command", "patch", "markdown", "html", "formatted", "toc"]
      .map((k) => properties[k]?.description)
      .find(Boolean) ??
    [properties.original?.description, properties.modified?.description]
      .filter(Boolean)
      .join(" · ");
  return { summary, rows: [] };
}
