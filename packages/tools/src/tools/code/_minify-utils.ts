import { generate } from "css-tree";
import { layoutXml } from "../xml/source-layout";
import { scanSql } from "../sql/sql-tokens";
import { htmlLayout, parseCss } from "./source-language";
export { layoutGraphql as minifyGraphql } from "./graphql-source";
export { minifyJavaScript as minifyCLikeCode } from "./javascript-source";
import { formatJsonSource } from "../json/format-source";

/**
 * Shared minification utilities.
 */

export function getByteSize(str: string): number {
  return new TextEncoder().encode(str).length;
}

export function calcReduction(original: string, minified: string): number {
  const origSize = getByteSize(original);
  const minSize = getByteSize(minified);
  return origSize > 0 ? Math.round(((origSize - minSize) / origSize) * 100) : 0;
}

export function minifyCss(code: string): string {
  return generate(parseCss(code));
}
export function minifyHtml(code: string): string {
  return htmlLayout(code, true).output;
}
export function minifyXml(code: string): string {
  return layoutXml(code, { removeComments: true, preserveDeclaration: true });
}

export function minifyJson(code: string): string {
  return formatJsonSource(code, 0);
}

export function minifySql(code: string): string {
  const result: string[] = [];
  let gap = false,
    newline = false,
    quoted = false;
  for (const t of scanSql(code)) {
    if (t.unclosed)
      throw new Error(
        "Unclosed SQL " + t.kind + " near character " + (t.offset + 1) + "."
      );
    if (
      t.kind === "space" ||
      t.kind === "line" ||
      (t.kind === "block" && !/^\/\*[!+]/.test(t.text))
    ) {
      gap = true;
      newline ||= /[\r\n]/.test(t.text);
      continue;
    }
    if (gap && result.length)
      result.push(quoted && t.kind === "string" && newline ? "\n" : " ");
    result.push(t.text);
    gap = false;
    newline = false;
    quoted = t.kind === "string";
  }
  return result.join("");
}
