/** The subset of the registry's JSON Schema used for interactive controls. */
export interface SchemaField {
  type?: string | string[];
  title?: string;
  description?: string;
  default?: unknown;
  enum?: unknown[];
  enumNames?: string[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  pattern?: string;
  additionalProperties?: boolean | SchemaField;
  items?: SchemaField;
  properties?: Record<string, SchemaField>;
  required?: string[];
  $ref?: string;
  $defs?: Record<string, SchemaField>;
}

export type Values = Record<string, unknown>;

export function isRecord(value: unknown): value is Values {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function resolveField(
  field: SchemaField,
  defs?: SchemaField["$defs"]
): SchemaField {
  if (!field.$ref?.startsWith("#/$defs/")) return field;
  const definition = defs?.[field.$ref.slice(8)];
  return definition ? { ...definition, ...field } : field;
}

const acronyms: Record<string, string> = {
  url: "URL",
  ssid: "SSID",
  gfm: "GFM",
  id: "ID",
  ip: "IP",
  uuid: "UUID",
  qr: "QR",
  api: "API",
  json: "JSON",
  sql: "SQL",
  html: "HTML",
  css: "CSS",
  svg: "SVG",
  utc: "UTC",
  xAxis: "X axis",
  yAxis: "Y axis",
  xLabel: "X label",
  yLabel: "Y label",
};

export function fieldName(key: string, field: SchemaField): string {
  if (
    /^color[12]$/.test(key) &&
    field.description &&
    /^(Start|End) color$/.test(field.description)
  )
    return field.description;
  if (Object.hasOwn(acronyms, key)) return acronyms[key]!;
  return (
    field.title ||
    key
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/^./, (c) => c.toUpperCase())
  ).replace(/\b(Url|Urls|Id|Api|Html|Json|Css|Svg|Sql|Utc)\b/g, (part) =>
    part === "Urls" ? "URLs" : part.toUpperCase()
  );
}

// A missing string is different from an intentionally empty string (e.g.,
// Find & Replace with no replacement). Leave optional keys and defaults to Zod.
export function prepareFields(schema: SchemaField, values: Values): Values {
  const next = { ...values };
  for (const key of schema.required ?? []) {
    const field = schema.properties?.[key];
    if (!field || field.default !== undefined || next[key] !== undefined)
      continue;
    if (field.type === "string" && !field.enum) next[key] = "";
    else if (field.type === "boolean") next[key] = false;
    else if (field.type === "object") next[key] = {};
  }
  return next;
}

export function newItem(field: SchemaField): unknown {
  return (
    field.default ??
    field.enum?.[0] ??
    (field.type === "array"
      ? []
      : field.type === "object"
        ? prepareFields(field, {})
        : field.type === "number" || field.type === "integer"
          ? (field.minimum ?? 0)
          : field.type === "boolean"
            ? false
            : "")
  );
}

export function numericStep(field: SchemaField): number {
  if (field.type === "integer") return 1;
  const fractional = [field.minimum, field.maximum, field.default].some(
    (n) => typeof n === "number" && !Number.isInteger(n)
  );
  return fractional || (field.maximum ?? Infinity) - (field.minimum ?? 0) <= 1
    ? 0.01
    : 1;
}

export function parseFields(text: string): Values | null {
  if (!text.trim()) return {};
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}
