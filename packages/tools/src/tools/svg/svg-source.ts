import { XMLValidator } from "fast-xml-parser";

// Keep the original spelling, entities and quotes. Rebuilding XML from an
// object model can reorder mixed text, repeated elements and namespaces.
interface SvgToken {
  raw: string;
  name: string;
  kind: "start" | "end" | "empty" | "text" | "comment" | "other";
  depth: number;
  preserve: boolean;
}

/** Namespace prefixes are arbitrary. Only use the local name to decide
 * whether inserting or removing whitespace could change text content. */
export function localName(name: string): string {
  return name.slice(name.lastIndexOf(":") + 1);
}

export function* svgTokens(source: string): Generator<SvgToken> {
  const tokens =
    /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(?:[^<>"']|"[^"]*"|'[^']*')+>|[^<]+/gy;
  let depth = 0;
  let protectedDepth = -1;
  while (tokens.lastIndex < source.length) {
    const raw = tokens.exec(source)?.[0];
    if (!raw)
      throw new Error("Could not read SVG markup. Check the XML syntax.");
    const name = /^<\/?([^\s/!?>]+)/.exec(raw)?.[1] ?? "";
    const kind = !name
      ? raw.startsWith("<!--")
        ? "comment"
        : raw.startsWith("<")
          ? "other"
          : "text"
      : raw.startsWith("</")
        ? "end"
        : raw.endsWith("/>")
          ? "empty"
          : "start";
    if (kind === "end") depth--;
    const preserve = protectedDepth >= 0;
    yield { raw, name, kind, depth, preserve };
    if (kind === "start") {
      if (
        !preserve &&
        (/^(?:text|tspan|textPath|title|desc|style|script|foreignObject|metadata)$/.test(
          localName(name)
        ) ||
          (raw.includes("xml:space") &&
            attributes(raw).get("xml:space") === "preserve"))
      )
        protectedDepth = depth;
      depth++;
    } else if (kind === "end" && depth === protectedDepth) protectedDepth = -1;
  }
}

export function svgSource(input: string): {
  svg: string;
  root: string;
  start: number;
  end: number;
} {
  const svg = input.trim();
  if (!svg) throw new Error("SVG input cannot be empty");
  const valid = XMLValidator.validate(svg);
  if (valid !== true)
    throw new Error(
      "Invalid SVG at line " + valid.err.line + ". " + valid.err.msg
    );
  let root = "";
  let start = 0;
  let end = 0;
  let offset = 0;
  for (const token of svgTokens(svg)) {
    if (
      !token.depth &&
      token.kind === "other" &&
      token.raw.startsWith("<![CDATA[")
    ) {
      throw new Error("CDATA must be inside the svg root element.");
    }
    if (
      (token.kind === "start" || token.kind === "empty") &&
      token.raw.indexOf("<", 1) >= 0
    ) {
      throw new Error("Escape less-than signs in SVG attributes as &lt;.");
    }
    if (!token.depth && (token.kind === "start" || token.kind === "empty")) {
      if (root || token.name !== "svg")
        throw new Error("Use a single svg root element.");
      root = token.raw;
      start = offset;
      end = offset + root.length;
    }
    if (!token.depth && token.kind === "end") end = offset;
    if (!token.depth && token.kind === "text" && token.raw.trim()) {
      throw new Error("Remove text outside the svg root element.");
    }
    offset += token.raw.length;
  }
  if (!root)
    throw new Error("Use a complete SVG document with an svg root element.");
  return { svg, root, start, end };
}

// Match each *whole* quoted value, so an attribute-like string within a
// different attribute (e.g. aria-label) never becomes a paint or a dimension.
export function mapAttributes(
  tag: string,
  update: (name: string, value: string) => string | null
): string {
  return tag.replace(
    /(\s+([^\s=/>]+)\s*=\s*)("[^"]*"|'[^']*')/g,
    (_all, prefix: string, name: string, quoted: string) => {
      const value = update(name, quoted.slice(1, -1));
      return value === null ? "" : prefix + quoted[0] + value + quoted[0];
    }
  );
}

export function attributes(tag: string): Map<string, string> {
  const values = new Map<string, string>();
  mapAttributes(tag, (name, value) => {
    values.set(name, value);
    return value;
  });
  return values;
}

export function encodedSvgUri(input: string): string {
  const { svg } = svgSource(input);
  // In addition to URL delimiters, escape apostrophes and parentheses so
  // the same URL works in single-quoted or double-quoted CSS url() values.
  const escaped = encodeURIComponent(svg).replace(
    /['()]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()
  );
  return "data:image/svg+xml," + escaped;
}

export function isPaint(name: string): boolean {
  return /^(?:fill|stroke|color|stop-color|lighting-color|flood-color)$/i.test(
    name
  );
}
