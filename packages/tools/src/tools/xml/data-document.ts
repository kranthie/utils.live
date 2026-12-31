import { XMLBuilder } from "fast-xml-parser";
import { bytesToBase64 } from "../../core/base64-bytes";
import { createToolError } from "../../core/errors";
import { INPUT_INVALID_FORMAT, LIMIT_SIZE } from "../../core/error-codes";
import { layoutXml } from "./source-layout";

interface Settings {
  rootName: string;
  arrayNodeName: string;
  indent: string;
  declaration: boolean;
}

function invalid(message: string): never {
  throw createToolError({ code: INPUT_INVALID_FORMAT, message });
}

// XML 1.0 NameStartChar and NameChar. Check names before the builder
// interpolates them, including options and keys on empty collections.
const first = String.raw`:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\u{10000}-\u{EFFFF}`;
const namePattern = new RegExp(
  "^[" +
    first +
    String.raw`][\u0300-\u036F\-.0-9\u00B7\u203F\u2040` +
    first +
    "]*$",
  "u"
);
function checkName(name: string): void {
  if (!namePattern.test(name))
    invalid(
      "Rename " +
        JSON.stringify(name) +
        ". XML names cannot start with digits or contain spaces."
    );
}

/** A list at document level requires one wrapper around its item elements.
 * A list under a mapping still repeats the field name for each member. */
export function xmlDocument(data: unknown, settings?: Settings): string {
  const {
    rootName = "root",
    arrayNodeName = "item",
    indent = "  ",
    declaration = true,
  } = settings ?? {};
  checkName(rootName);
  checkName(arrayNodeName);
  if (!/^[ \t]{0,16}$/.test(indent))
    invalid("Use up to 16 spaces or tabs for XML indentation.");

  let count = 0;
  function prepare(value: unknown, depth: number, wrapList: boolean): unknown {
    if (depth > 256 || ++count > 100_000)
      throw createToolError({
        code: LIMIT_SIZE,
        message:
          "Select a smaller section with at most 100,000 values and 256 levels for XML export.",
      });
    if (value instanceof Date) return value.toISOString();
    if (value instanceof Uint8Array) return bytesToBase64(value);
    if (value === null || typeof value !== "object") return value ?? "";
    if (Array.isArray(value)) {
      if (!value.length) return "";
      const items = value.map((item: unknown) =>
        prepare(item, depth + 1, true)
      );
      return wrapList ? { [arrayNodeName]: items } : items;
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, child]: [string, unknown]) => {
        // Preserve the attribute and text conventions of XML to JSON.
        const attribute = key.startsWith("@_");
        if (key !== "#text") checkName(attribute ? key.slice(2) : key);
        const item = prepare(child, depth + 1, false);
        if ((attribute || key === "#text") && typeof item === "object")
          invalid(
            "Use a scalar value for the XML field " + JSON.stringify(key) + "."
          );
        return [key, item];
      })
    );
  }

  const builder = new XMLBuilder({
    ignoreAttributes: false,
    suppressEmptyNode: false,
    format: false,
  });
  const body = String(builder.build({ [rootName]: prepare(data, 0, true) }));
  const header = declaration ? '<?xml version="1.0" encoding="UTF-8"?>' : "";
  return layoutXml(header + body, { indent });
}
