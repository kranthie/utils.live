import { XMLValidator } from "fast-xml-parser";
import { XML_PARSE_ERROR, LIMIT_SIZE } from "../../core/error-codes";
import { createToolError, sourcePosition } from "../../core/errors";

export function invalidXmlCharacter(
  source: string
): { message: string; line: number; column: number } | undefined {
  // XML 1.0 Char, including supplementary Unicode scalar values.
  const offset = source.search(
    /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u
  );
  if (offset === -1) return;
  const code = source
    .codePointAt(offset)!
    .toString(16)
    .toUpperCase()
    .padStart(4, "0");
  return {
    message: `U+${code} cannot appear in XML 1.0. Remove or replace that character.`,
    ...sourcePosition(source, offset),
  };
}

/** Infer only values whose plain spelling survives serialization. Converting
 * 007, 1.00 or long IDs would collapse distinct XML values during comparison. */
export function xmlTagValue(
  _name: string,
  text: string
): string | number | boolean {
  if (text === "true" || text === "false") return text === "true";
  const number = Number(text);
  if (
    Number.isFinite(number) &&
    (!Number.isInteger(number) || Number.isSafeInteger(number)) &&
    String(number) === text
  )
    return number;
  return text;
}

function invalid(message: string): never {
  throw createToolError({
    code: XML_PARSE_ERROR,
    message: `Invalid XML: ${message}`,
  });
}

/** Return the end of a validated markup token, skipping quoted attribute
 * values, comments and internal declarations within a document type.
 */
function markupEnd(source: string, start: number): number {
  const terminator = source.startsWith("<!--", start)
    ? "-->"
    : source.startsWith("<![CDATA[", start)
      ? "]]>"
      : source.startsWith("<?", start)
        ? "?>"
        : undefined;
  if (terminator) {
    const end = source.indexOf(terminator, start + 2);
    if (end < 0) invalid("Unclosed markup.");
    return end + terminator.length;
  }
  let subset = false;
  for (let i = start + 1; i < source.length; i++) {
    const ch = source[i]!;
    if (ch === "'" || ch === '"') {
      i = source.indexOf(ch, i + 1);
      if (i < 0) invalid("Unclosed quoted value.");
    } else if (ch === "[") subset = true;
    else if (ch === "]") subset = false;
    else if (
      ch === "<" &&
      subset &&
      (source.startsWith("<!--", i) || source.startsWith("<?", i))
    )
      i = markupEnd(source, i) - 1;
    else if (ch === ">" && !subset) return i + 1;
  }
  invalid("Unclosed tag.");
}

interface Element {
  open: string;
  preserve: boolean;
  mixed: boolean;
  children: { text: boolean; value: string }[];
}

interface Layout {
  indent?: string;
  removeComments?: boolean;
  preserveDeclaration?: boolean;
}

/** Check the same source boundaries used by the formatter, without
 * building a second copy of the document for the validator. */
export function checkXml(source: string): void {
  inspectXml(source);
}

/** Only replace whitespace in element-only content. Keep the original markup
 * so text, entities, processing instructions and CDATA are never re-encoded.
 */
export function layoutXml(source: string, options: Layout): string {
  return inspectXml(source, options);
}

function inspectXml(source: string, options?: Layout): string {
  function invalidAt(offset: number, message: string): never {
    throw createToolError({
      code: XML_PARSE_ERROR,
      message: "Invalid XML: " + message,
      ...sourcePosition(source, offset),
    });
  }
  const character = invalidXmlCharacter(source);
  if (character) throw createToolError({ code: XML_PARSE_ERROR, ...character });
  const validation = XMLValidator.validate(source);
  if (validation !== true) {
    const { msg, line, col } = validation.err;
    throw createToolError({
      code: XML_PARSE_ERROR,
      message: `Invalid XML: ${msg}`,
      line,
      column: col,
    });
  }

  const stack: Element[] = [];
  let current: Element = {
    open: "",
    preserve: false,
    mixed: false,
    children: [],
  };
  let roots = 0;
  let remaining = 16 * 1024 * 1024;
  function content(): string {
    if (!options) return "";
    const { children, preserve, mixed } = current;
    if (preserve || mixed || children.every((child) => child.text)) {
      return children.map((child) => child.value).join("");
    }
    const elements = children
      .filter((child) => !child.text)
      .map((child) => child.value);
    const { indent } = options;
    if (indent === undefined) return elements.join("");
    if (!stack.length) return elements.join("\n");
    const depth = stack.length;
    remaining -= (depth * indent.length + 1) * (elements.length + 1);
    if (remaining < 0) {
      throw createToolError({
        code: LIMIT_SIZE,
        message:
          "The indentation adds over 16 million characters. Use a shorter indent or select a smaller XML section.",
      });
    }
    const line = "\n" + indent.repeat(depth - 1);
    const childLine = line + indent;
    return childLine + elements.join(childLine) + line;
  }

  for (let pos = source.startsWith("\uFEFF") ? 1 : 0; pos < source.length; ) {
    if (source[pos] !== "<") {
      const next = source.indexOf("<", pos);
      const value = source.slice(pos, next < 0 ? source.length : next);
      // The parser can accept text after a self-closing root and then
      // silently discard it. Only XML whitespace belongs outside the root.
      const nonSpace = value.search(/[^ \t\r\n]/);
      if (!stack.length && nonSpace !== -1)
        invalidAt(pos + nonSpace, "Text outside the root element.");
      pos += value.length;
      if (!options) continue;
      // Spaces between inline elements may separate words. Only consider
      // line-based indentation disposable inside a document element.
      if (stack.length && (nonSpace !== -1 || !/[\r\n]/.test(value)))
        current.mixed = true;
      current.children.push({ text: true, value });
      continue;
    }

    const start = pos;
    const end = markupEnd(source, pos);
    let token = source.slice(pos, end);
    pos = end;
    if (token.startsWith("</")) {
      if (!stack.length) invalid("Unexpected closing tag.");
      if (options) token = current.open + content() + token;
      current = stack.pop()!;
    } else if (token.startsWith("<?")) {
      if (options?.preserveDeclaration === false && /^<\?xml\s/.test(token))
        continue;
    } else if (token.startsWith("<!")) {
      if (token.startsWith("<!--") && options?.removeComments) continue;
      if (token.startsWith("<![CDATA[")) {
        if (!stack.length) invalidAt(start, "CDATA outside the root element.");
        current.mixed = true;
      }
    } else {
      if (!stack.length && ++roots > 1)
        invalidAt(start, "Expected a single root element.");
      const lessThan = token.indexOf("<", 1);
      if (lessThan >= 0)
        invalidAt(
          start + lessThan,
          "Escape the less-than sign in attribute values as &lt;."
        );
      if (!token.endsWith("/>")) {
        stack.push(current);
        // Match complete quoted attributes so an xml:space-like substring
        // inside another attribute cannot change the whitespace policy.
        let preserve = current.preserve;
        for (const match of token.matchAll(
          /\s([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
        )) {
          if (match[1] === "xml:space")
            preserve = (match[2] ?? match[3]) !== "default";
        }
        current = { open: token, preserve, mixed: false, children: [] };
        continue;
      }
    }
    if (options) current.children.push({ text: false, value: token });
  }
  if (stack.length || roots !== 1)
    invalid("Expected a complete document with one root element.");
  return content();
}
