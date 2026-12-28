type Values = Record<string, unknown>;
type Property = { type?: string; enum?: unknown[] };
type Kind = "options" | "inputs";

// Generator fields can contain document contents, contact details and account identifiers.
// Remember configuration counts and sizes; other numeric generator inputs stay in memory.
const generatorNumbers = new Set([
  "count",
  "length",
  "size",
  "width",
  "height",
  "wordCount",
]);
const legacyPrefixes = {
  options: "utils.live:tool-options:",
  inputs: "utils.live:tool-input-values:",
};

function filter(values: unknown, schema: Values, kind: Kind): Values {
  if (!values || typeof values !== "object" || Array.isArray(values)) return {};
  const properties = (schema.properties ?? {}) as Record<string, Property>;
  const entries: [string, unknown][] = [];
  for (const [name, value] of Object.entries(values)) {
    const prop = properties[name];
    if (!prop) continue;
    if (prop.enum?.includes(value)) {
      entries.push([name, value]);
    } else if (
      prop.type === "boolean" &&
      (typeof value === "boolean" || value === "true" || value === "false")
    ) {
      entries.push([name, value === true || value === "true"]);
    } else if (
      (prop.type === "number" || prop.type === "integer") &&
      (kind === "options" || generatorNumbers.has(name)) &&
      (typeof value === "number" ||
        (typeof value === "string" && value.trim() !== "")) &&
      Number.isFinite(Number(value))
    ) {
      entries.push([name, Number(value)]);
    }
  }
  return Object.fromEntries(entries);
}

function key(id: string, kind: Kind): string {
  const version =
    id === "math/length-converter" && kind === "options" ? "v3" : "v2";
  return `utils.live:preferences:${version}:${kind}:${id}`;
}

export function savePreferences(
  id: string,
  kind: Kind,
  values: Values,
  schema: Values
): void {
  try {
    const saved = filter(values, schema, kind);
    localStorage.removeItem(legacyPrefixes[kind] + id);
    if (id === "math/length-converter" && kind === "options") {
      localStorage.removeItem(
        "utils.live:preferences:v2:options:math/length-converter"
      );
    }
    if (Object.keys(saved).length)
      localStorage.setItem(key(id, kind), JSON.stringify(saved));
    else localStorage.removeItem(key(id, kind));
  } catch {
    // Storage can be disabled or full. Current inputs still work.
  }
}

export function readPreferences(
  id: string,
  kind: Kind,
  schema: Values
): Values {
  try {
    const legacyKey = legacyPrefixes[kind] + id;
    const current = localStorage.getItem(key(id, kind));
    const length = id === "math/length-converter" && kind === "options";
    const old = length
      ? localStorage.getItem(
          "utils.live:preferences:v2:options:math/length-converter"
        )
      : null;
    const raw = current ?? old ?? localStorage.getItem(legacyKey);
    if (raw === null) return {};
    localStorage.removeItem(legacyKey);
    const saved = filter(JSON.parse(raw), schema, kind);
    if (length && current === null) {
      // The legacy "nm" option meant nautical miles. Preserve the distance
      // while allowing newly selected nanometers to persist independently.
      for (const side of ["from", "to"])
        if (saved[side] === "nm") saved[side] = "nmi";
    }
    savePreferences(id, kind, saved, schema);
    return saved;
  } catch {
    return {};
  }
}

export async function migrateLegacyPreferences(): Promise<void> {
  try {
    const keys = Object.keys(localStorage).filter((name) =>
      Object.values(legacyPrefixes).some((prefix) => name.startsWith(prefix))
    );
    if (!keys.length) return;
    // Only returning clients with old settings need schemas for tools they haven't reopened.
    const [{ loadToolById }, { toJSONSchema }] = await Promise.all([
      import("@utils-live/tools/runtime"),
      import("zod"),
    ]);
    for (const oldKey of keys) {
      const kind = oldKey.startsWith(legacyPrefixes.inputs)
        ? "inputs"
        : "options";
      const id = oldKey.slice(legacyPrefixes[kind].length);
      const tool = await loadToolById(id);
      const schema =
        kind === "inputs" ? tool?.inputSchema : tool?.optionsSchema;
      readPreferences(
        id,
        kind,
        schema ? toJSONSchema(schema, { unrepresentable: "any" }) : {}
      );
    }
  } catch {
    // On a later visit the migration retries any remaining keys.
  }
}
