import { tokenizer } from "acorn";
import { parseJavaScript } from "./javascript-source";

/**
 * Erase a deliberately small subset of TS while retaining line numbers.
 * Only edit type positions, never object values, quoted text or comparisons.
 * All callers parse the result as JavaScript before returning it.
 */
export function eraseTypes(source: string): string {
  let validJs = false;
  try {
    parseJavaScript(source);
    // A simple TypeScript generic call can also parse as a pair of JS comparisons.
    if (!/<[\w$]+>\(/.test(source)) return source;
    validJs = true;
  } catch {
    // Input with annotations is not yet JavaScript.
  }
  const tokens = [
    ...tokenizer(source, { ecmaVersion: "latest", sourceType: "module" }),
  ];
  const words = tokens.map((t) => source.slice(t.start, t.end));
  const pieces: string[] = [];
  let cursor = 0;
  function erase(start: number, stop: number): void {
    const from = tokens[start]!.start,
      to = tokens[stop - 1]!.end;
    pieces.push(
      source.slice(cursor, from),
      source.slice(from, to).replace(/[^\r\n]/g, " ")
    );
    cursor = to;
  }
  function balanced(start: number, left: string, right: string): number {
    let depth = 0;
    for (let i = start; i < words.length; i++) {
      if (words[i] === left) depth++;
      else if (words[i] === right && --depth === 0) return i + 1;
    }
    throw new Error(
      "Unclosed TypeScript declaration near character " +
        (tokens[start]!.start + 1)
    );
  }
  function typeEnd(start: number): number {
    let end = start;
    do {
      if (words[end] === "|" || words[end] === "&") end++;
      if (!/^[\w$]+$/.test(words[end] ?? "")) break;
      end++;
      while (words[end] === ".") end += 2;
      if (words[end] === "<") end = balanced(end, "<", ">");
      while (words[end] === "[" && words[end + 1] === "]") end += 2;
    } while (words[end] === "|" || words[end] === "&");
    return end;
  }
  // Pair structural tokens once. Commas inside defaults do not start another parameter.
  const openings: number[] = [];
  const pairs = new Map<number, number>();
  for (const [i, t] of tokens.entries()) {
    if (["(", "[", "{", "${"].includes(t.type.label)) openings.push(i);
    else if ([")", "]", "}"].includes(t.type.label) && openings.length)
      pairs.set(openings.pop()!, i);
  }
  const annotations = new Set<number>();
  const genericFunctions = new Set<number>();
  function collectParams(open: number): void {
    const end = pairs.get(open);
    if (end === undefined) return;
    const fn =
      words[open - 1] === "function" ||
      words[open - 2] === "function" ||
      genericFunctions.has(open);
    const arrow =
      words[end + 1] === "=>" ||
      (words[end + 1] === ":" && words[typeEnd(end + 2)] === "=>");
    if (!fn && !arrow) return;
    for (let pos = open + 1; pos < end; pos++) {
      if (
        (pos === open + 1 || words[pos - 1] === ",") &&
        tokens[pos]?.type.label === "name"
      ) {
        const colon = pos + (words[pos + 1] === "?" ? 2 : 1);
        if (words[colon] === ":") {
          annotations.add(colon);
          pos = typeEnd(colon + 1) - 1;
          continue;
        }
      }
      pos = pairs.get(pos) ?? pos;
    }
    if (words[end + 1] === ":") annotations.add(end + 1);
  }
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    if (
      word === "<" &&
      words[i + 2] === ">" &&
      words[i + 3] === "(" &&
      tokens[i - 1]?.type.label === "name" &&
      tokens[i + 1]?.type.label === "name" &&
      tokens[i - 1]!.end === tokens[i]!.start &&
      tokens[i + 2]!.end === tokens[i + 3]!.start
    ) {
      if (words[i - 2] === "function") genericFunctions.add(i + 3);
      erase(i, i + 3);
      i += 2;
    } else if (validJs) continue;
    else if (word === "interface" && tokens[i + 1]?.type.label === "name") {
      const open = words.indexOf("{", i + 2);
      const end = pairs.get(open);
      if (end === undefined)
        throw new Error("Expected a TypeScript interface body.");
      erase(words[i - 1] === "export" ? i - 1 : i, end + 1);
      i = end;
    } else if (
      word === "type" &&
      words[i + 2] === "=" &&
      tokens[i + 1]?.type.label === "name"
    ) {
      const end =
        words[i + 3] === "{" ? (pairs.get(i + 3) ?? i) + 1 : typeEnd(i + 3);
      if (words[end] === ";") {
        erase(words[i - 1] === "export" ? i - 1 : i, end + 1);
        i = end;
      }
    } else if (word === "<" && words[i - 2] === "function") {
      const end = balanced(i, "<", ">");
      genericFunctions.add(end);
      erase(i, end);
      i = end - 1;
    } else if (word === "(") collectParams(i);
    else if (
      word === ":" &&
      (annotations.has(i) ||
        ["const", "let", "var"].includes(words[i - 2] ?? ""))
    ) {
      const next = typeEnd(i + 1);
      if (
        next > i + 1 &&
        (next === words.length ||
          ["=", ",", ")", "{", "=>", ";"].includes(words[next] ?? ""))
      ) {
        erase(words[i - 1] === "?" ? i - 1 : i, next);
        i = next - 1;
      }
    } else if (
      word === "as" &&
      !["{", ",", "*", "."].includes(words[i - 1] ?? "")
    ) {
      const next = typeEnd(i + 1);
      // Import/export aliases also use "as". Keep them in module clauses.
      if (
        next > i + 1 &&
        !["from", ","].includes(words[next] ?? "") &&
        words[next] !== "}"
      ) {
        erase(i, next);
        i = next - 1;
      }
    }
  }
  const output = pieces.join("") + source.slice(cursor);
  try {
    parseJavaScript(output);
  } catch (error) {
    throw new Error(
      "Expected JavaScript or simple TypeScript annotations. Use the TypeScript compiler for advanced syntax. " +
        (error instanceof Error ? error.message : "")
    );
  }
  return output;
}
