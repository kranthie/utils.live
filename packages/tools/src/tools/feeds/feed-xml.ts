import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";

// An ordered XML element stores its children under the tag name, separate
// from the attribute map. Always select direct children. An item, comment or
// CDATA block can contain the same names as a channel.
export type Element = Record<string, unknown> & {
  ":@"?: Record<string, string>;
  "#text"?: string;
};

const options = { preserveOrder: true, ignoreAttributes: false };

export class FeedSyntaxError extends Error {
  readonly line: number;
  readonly column: number;
  constructor(line: number, column: number, detail: string) {
    super("Invalid XML at line " + line + ", column " + column + ". " + detail);
    this.line = line;
    this.column = column;
  }
}

export function feedRoot(xml: string): Element {
  if (!xml.trim()) throw new Error("Input cannot be empty");
  const validation = XMLValidator.validate(xml);
  if (validation !== true) {
    const { line, col, msg } = validation.err;
    throw new FeedSyntaxError(line, col, msg);
  }
  const roots = new XMLParser({
    ...options,
    ignoreDeclaration: true,
    ignorePiTags: true,
    // Keep identifiers such as 0012 as text and decode numeric character
    // references alongside the five predefined XML entities.
    parseTagValue: false,
    htmlEntities: true,
    trimValues: false,
  }).parse(xml) as Element[];
  if (roots.length !== 1) throw new Error("Expected one XML root element");
  return roots[0]!;
}

function contents(element?: Element): Element[] {
  if (!element) return [];
  const key = Object.keys(element).find((name) => name !== ":@");
  return key && Array.isArray(element[key]) ? (element[key] as Element[]) : [];
}

export function elements(parent: Element | undefined, tag: string): Element[] {
  return contents(parent).filter((row) => Object.hasOwn(row, tag));
}

export function attribute(element: Element | undefined, key: string): string {
  return element?.[":@"]?.["@_" + key] ?? "";
}

export function textAt(parent: Element | undefined, tag: string): string {
  const children = contents(elements(parent, tag)[0]);
  if (children.some((child) => !Object.hasOwn(child, "#text"))) {
    // Preserve nested XHTML as source text in the JSON export.
    return new XMLBuilder(options).build(children).trim();
  }
  return children
    .map((row) => row["#text"])
    .join("")
    .trim();
}
