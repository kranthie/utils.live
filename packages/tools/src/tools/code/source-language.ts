import { parse } from "css-tree";
import { scanSql } from "../sql/sql-tokens";
import { parseJavaScript } from "./javascript-source";
import { stripPythonComments } from "./_format-utils";

type Language = "javascript" | "css" | "python" | "sql" | "html";

export function sourceLanguage(code: string): Language {
  const text = code.trimStart().replace(/^(?:\/\*[\s\S]*?\*\/\s*)+/, "");
  if (/^<(?:!|[a-z])/i.test(text)) return "html";
  if (
    /^(?:const|let|var|function|export|async|return)\b/.test(text) ||
    /^--[$\w]+[ \t]*(?:;|$)/.test(text)
  )
    return "javascript";
  if (
    /^(?:--|(?:select|insert|update|delete|create|alter|drop|with|merge|explain)\b)/i.test(
      text
    )
  )
    return "sql";
  // A CSS ID rule beginning with # would otherwise be deleted as a Python comment.
  if (/^#[\w-]+[^{};\r\n]*\s*\{/.test(text)) return "css";
  if (
    /^(?:def |from [\w.]+ import |class [\w()]+:|import [\w.]+(?: as \w+)?\s*$|print\(|#(?!!))/m.test(
      text
    )
  )
    return "python";
  if (/^(?:import|class)\b/.test(text)) return "javascript";
  if (/^(?:[.@][\w-]+[^{]*\{|[a-z][\w\s:>,.-]*\{\s*[\w-]+\s*:)/i.test(text))
    return "css";
  return "javascript";
}

/** Keep text boundaries around inline tags and raw content in literal blocks. */
export function htmlLayout(
  code: string,
  minify: boolean
): { output: string; commentsRemoved: number } {
  const tokens =
    /<!--[\s\S]*?-->|<(pre|script|style|textarea|title)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>|<[a-z!/](?:"[^"]*"|'[^']*'|[^'">])*>|[ \t\n\f\r]+/gi;
  let commentsRemoved = 0;
  const result = code.replace(tokens, (item) => {
    if (item.startsWith("<!--")) {
      commentsRemoved++;
      return "";
    }
    return minify && /^\s/.test(item) ? " " : item;
  });
  return {
    output: minify ? result.replace(/^ | $/g, "") : result,
    commentsRemoved,
  };
}

export function parseCss(
  code: string,
  comment?: (start: number, end: number) => void
): ReturnType<typeof parse> {
  return parse(code, {
    positions: true,
    onComment: (_, loc) => {
      const { start, end } = loc;
      if (
        end.offset - start.offset < 4 ||
        code.slice(end.offset - 2, end.offset) !== "*/"
      )
        throw new Error(
          "Unclosed CSS comment near character " + (start.offset + 1) + "."
        );
      comment?.(start.offset, end.offset);
    },
    onParseError: (error) => {
      if (!comment) throw error;
    },
  });
}

export function removeComments(
  code: string,
  language: Language,
  preserveJsdoc: boolean
): { output: string; commentsRemoved: number } {
  const spans: { start: number; end: number }[] = [];
  switch (language) {
    case "html":
      return htmlLayout(code, false);
    case "python":
      return stripPythonComments(code);
    case "css":
      parseCss(code, (start, end) => spans.push({ start, end }));
      break;
    case "sql":
      for (const t of scanSql(code)) {
        if (t.unclosed)
          throw new Error(
            "Unclosed SQL " + t.kind + " near character " + (t.offset + 1) + "."
          );
        if (
          t.kind === "line" ||
          (t.kind === "block" && !/^\/\*[!+]/.test(t.text))
        )
          spans.push({ start: t.offset, end: t.offset + t.text.length });
      }
      break;
    case "javascript":
      for (const t of parseJavaScript(code).comments) {
        if (t.start === 0 && code.startsWith("#!")) continue;
        if (preserveJsdoc && code.startsWith("/**", t.start)) continue;
        spans.push(t);
      }
      break;
  }
  let from = 0;
  const pieces: string[] = [];
  for (const { start, end } of spans) {
    pieces.push(code.slice(from, start));
    // Removing a block comment must not join identifiers or change a return statement.
    if (
      /[\r\n\u2028\u2029]/.test(code.slice(start, end)) &&
      !/[\r\n]/.test(code[start - 1] ?? "") &&
      !/[\r\n]/.test(code[end] ?? "")
    )
      pieces.push("\n");
    else if (
      start &&
      end < code.length &&
      /\S/.test(code[start - 1]!) &&
      /\S/.test(code[end]!)
    )
      pieces.push(" ");
    from = end;
  }
  pieces.push(code.slice(from));
  return { output: pieces.join(""), commentsRemoved: spans.length };
}
