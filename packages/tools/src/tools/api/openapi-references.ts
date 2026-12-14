type Path = (string | number)[];
type Report = (path: Path, message: string) => void;

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function pointer(path: Path): string {
  return (
    "#" +
    path
      .map((key) => "/" + String(key).replace(/~/g, "~0").replace(/\//g, "~1"))
      .join("")
  );
}

// Only visit fields containing OpenAPI objects. Examples, defaults, extensions
// and schema property names may legitimately contain the literal key "$ref".
interface Fields {
  one?: Record<string, string>;
  maps?: Record<string, string>;
  lists?: Record<string, string>;
  ref?: boolean;
}

const parameterFields: Fields = {
  ref: true,
  one: { schema: "schema", items: "schema" },
  maps: { content: "media", examples: "example" },
};

const fields: Record<string, Fields> = {
  document: {
    one: { components: "components" },
    maps: {
      paths: "path",
      webhooks: "path",
      definitions: "schema",
      securityDefinitions: "securityScheme",
      parameters: "parameter",
      responses: "response",
    },
  },
  components: {
    maps: {
      schemas: "schema",
      responses: "response",
      parameters: "parameter",
      examples: "example",
      requestBodies: "body",
      headers: "header",
      securitySchemes: "securityScheme",
      links: "link",
      callbacks: "callback",
      pathItems: "path",
      mediaTypes: "media",
    },
  },
  path: {
    ref: true,
    one: Object.fromEntries(
      [
        "get",
        "put",
        "post",
        "delete",
        "options",
        "head",
        "patch",
        "trace",
        "query",
      ].map((k) => [k, "operation"])
    ),
    lists: { parameters: "parameter" },
    maps: { additionalOperations: "operation" },
  },
  operation: {
    one: { requestBody: "body" },
    maps: { responses: "response", callbacks: "callback" },
    lists: { parameters: "parameter" },
  },
  parameter: parameterFields,
  header: parameterFields,
  response: {
    ref: true,
    one: { schema: "schema" },
    maps: { content: "media", headers: "header", links: "link" },
  },
  body: { ref: true, maps: { content: "media" } },
  media: {
    ref: true,
    one: { schema: "schema", itemSchema: "schema" },
    maps: { examples: "example", encoding: "encoding" },
  },
  encoding: { maps: { headers: "header" } },
  example: { ref: true },
  link: { ref: true },
  securityScheme: { ref: true },
  callback: { ref: true },
  schema: {
    ref: true,
    one: Object.fromEntries(
      [
        "additionalProperties",
        "additionalItems",
        "contains",
        "contentSchema",
        "else",
        "if",
        "items",
        "not",
        "propertyNames",
        "then",
        "unevaluatedItems",
        "unevaluatedProperties",
      ].map((k) => [k, "schema"])
    ),
    maps: {
      properties: "schema",
      patternProperties: "schema",
      $defs: "schema",
      definitions: "schema",
      dependentSchemas: "schema",
    },
    lists: {
      allOf: "schema",
      anyOf: "schema",
      oneOf: "schema",
      prefixItems: "schema",
    },
  },
};

interface Location {
  value: unknown;
  path: Path;
}

function lookupPointer(
  resource: Location,
  fragment: string
): Location | undefined {
  let { value } = resource;
  const path = [...resource.path];
  if (!fragment) return resource;
  for (const part of fragment.slice(1).split("/")) {
    const key = part.replace(/~1/g, "/").replace(/~0/g, "~");
    if (
      Array.isArray(value) &&
      /^(0|[1-9]\d*)$/.test(key) &&
      Object.hasOwn(value, key)
    ) {
      path.push(Number(key));
      value = value[Number(key)];
    } else if (isObject(value) && Object.hasOwn(value, key)) {
      path.push(key);
      value = value[key];
    } else return undefined;
  }
  return { value, path };
}

// The reference context determines the target's type. In particular a reusable
// empty Schema Object can also satisfy a Path Item; its location alone proves
// nothing about its shape (OAS 3.1 Structural Interoperability).
function compatibleTarget(
  kind: string,
  target: unknown,
  version: string
): boolean {
  if (typeof target === "boolean" && kind === "schema")
    return /^3\.[12]\./.test(version);
  if (!isObject(target)) return false;
  if (Object.hasOwn(target, "$ref")) return true; // The worklist follows this link in the same context.
  const only = (allowed: string[]): boolean =>
    Object.keys(target).every(
      (key) => key.startsWith("x-") || allowed.includes(key)
    );
  switch (kind) {
    case "response":
      if (!version.startsWith("3.2.") && typeof target.description !== "string")
        return false;
      return only(
        version === "2.0"
          ? ["description", "schema", "headers", "examples"]
          : [
              "description",
              "headers",
              "content",
              "links",
              ...(version.startsWith("3.2.") ? ["summary"] : []),
            ]
      );
    case "parameter":
      return typeof target.name === "string" && typeof target.in === "string";
    case "header":
      return version === "2.0"
        ? typeof target.type === "string" && !Object.hasOwn(target, "in")
        : only([
            "description",
            "required",
            "deprecated",
            "schema",
            "content",
            "style",
            "explode",
            "example",
            "examples",
          ]);
    case "media":
      return only([
        "schema",
        "itemSchema",
        "example",
        "examples",
        "encoding",
        "itemEncoding",
        "prefixEncoding",
      ]);
    case "callback":
      return Object.entries(target).every(
        ([key, item]) => key.startsWith("x-") || isObject(item)
      );
    case "body":
      return isObject(target.content);
    case "path":
      return only([
        ...Object.keys(fields.path!.one!),
        "parameters",
        "servers",
        "description",
        "summary",
        "additionalOperations",
      ]);
    case "securityScheme":
      return (
        typeof target.type === "string" &&
        [
          "apiKey",
          "basic",
          "http",
          "oauth2",
          "openIdConnect",
          "mutualTLS",
        ].includes(target.type)
      );
    case "link":
      return (
        typeof target.operationRef === "string" ||
        typeof target.operationId === "string"
      );
    case "example":
      return only([
        "summary",
        "description",
        "value",
        "externalValue",
        "dataValue",
        "serializedValue",
      ]);
    default:
      return true;
  }
}

type Inspect = (kind: string, value: unknown, path: Path) => void;
interface Reference {
  kind: string;
  source: Record<string, unknown>;
  path: Path;
  resource: Location;
}

export function checkOpenapiReferences(
  document: Record<string, unknown>,
  error: Report,
  warn: Report,
  inspect?: Inspect
): void {
  const version = String(document.openapi ?? document.swagger);
  const references: Reference[] = [];
  const visited = new WeakMap<object, Set<string>>();
  const resources = new WeakMap<object, Location>();
  const chains = new Map<string, Map<object, { next: object; path: Path }>>();

  function check({ kind, source, path, resource }: Reference): void {
    const ref = source.$ref;
    if (typeof ref !== "string") return error(path, "$ref must be a string");
    if (!ref.startsWith("#"))
      return warn(path, "External or relative reference left unchecked");
    let fragment: string;
    try {
      fragment = decodeURIComponent(ref.slice(1));
    } catch {
      return error(path, "Invalid percent escape in reference");
    }
    if (fragment && !fragment.startsWith("/"))
      return warn(path, "Named anchor left unchecked");
    if (/~(?![01])/.test(fragment))
      return error(path, "Invalid JSON Pointer escape in reference");
    const target = lookupPointer(resource, fragment);
    if (!target) return error(path, `Unresolved local reference ${ref}`);
    if (!compatibleTarget(kind, target.value, version))
      return error(
        path,
        `Reference ${ref} does not point to a compatible ${kind}.`
      );
    // A pure non-schema reference chain must eventually point to a concrete
    // object. Recursive schemas and Path Items with their own fields may also
    // supply meaningful structure at the referring position.
    if (
      kind !== "schema" &&
      isObject(target.value) &&
      Object.hasOwn(target.value, "$ref") &&
      (kind !== "path" || Object.keys(source).length === 1)
    ) {
      const links =
        chains.get(kind) ?? new Map<object, { next: object; path: Path }>();
      links.set(source, { next: target.value, path });
      chains.set(kind, links);
    }
    if (isObject(target.value) && !visited.get(target.value)?.has(kind)) {
      visit(
        kind,
        target.value,
        target.path,
        resources.get(target.value) ?? resource
      );
    }
  }

  function visit(
    kind: string,
    value: unknown,
    path: Path,
    resource: Location
  ): void {
    inspect?.(kind, value, path);
    if (!isObject(value)) return;
    const seen = visited.get(value) ?? new Set<string>();
    seen.add(kind);
    visited.set(value, seen);
    const shape = fields[kind]!;
    if (
      kind === "schema" &&
      typeof value.$id === "string" &&
      /^3\.[12]\./.test(version)
    )
      resource = { value, path };
    resources.set(value, resource);
    if (shape.ref && Object.hasOwn(value, "$ref")) {
      references.push({
        kind,
        source: value,
        path: [...path, "$ref"],
        resource,
      });
      // Only schema and path item objects can contain both $ref and structural
      // siblings. summary and description on a Reference Object aren't children.
      if (kind !== "schema" && kind !== "path") return;
    }
    for (const [key, child] of Object.entries(shape.one ?? {})) {
      if (Object.hasOwn(value, key))
        visit(child, value[key], [...path, key], resource);
    }
    for (const [key, child] of Object.entries(shape.maps ?? {})) {
      const map = value[key];
      if (!isObject(map)) continue;
      for (const [name, item] of Object.entries(map)) {
        if (
          (key === "paths" || (kind === "operation" && key === "responses")) &&
          name.startsWith("x-")
        )
          continue;
        visit(child, item, [...path, key, name], resource);
      }
    }
    for (const [key, child] of Object.entries(shape.lists ?? {})) {
      const list = value[key];
      if (Array.isArray(list))
        list.forEach((item, i) =>
          visit(child, item, [...path, key, i], resource)
        );
    }
    if (kind === "callback") {
      for (const [key, child] of Object.entries(value)) {
        if (key !== "$ref" && !key.startsWith("x-"))
          visit("path", child, [...path, key], resource);
      }
    }
  }
  visit("document", document, [], { value: document, path: [] });
  // Follow each object in each expected role once, including targets stored in
  // extension fields. This keeps recursive schemas and chains finite.
  for (const reference of references) check(reference);
  for (const [kind, links] of chains) {
    const finished = new Set<object>();
    for (const start of links.keys()) {
      const trail = new Set<object>();
      let node = start;
      while (!finished.has(node)) {
        const edge = links.get(node);
        if (!edge) break;
        if (trail.has(node)) {
          error(
            edge.path,
            `Circular reference chain has no concrete ${kind} target.`
          );
          break;
        }
        trail.add(node);
        node = edge.next;
      }
      for (const entry of trail) finished.add(entry);
    }
  }
}
