import { marked, type Token, type Tokens } from "marked";
import { fenceLines } from "./document-lines";

/** Keep converted fragments opaque while applying line-level replacements.
 * Callback replacement leaves dollar signs in the original values intact. */
export function stashFragments(input: string): {
  save: (value: string) => string;
  restore: (value: string) => string;
} {
  let marker = "\uE000";
  while (input.includes(marker)) marker += marker;
  const fragments: string[] = [];
  const save = (value: string): string =>
    marker + (fragments.push(value) - 1) + marker;
  const restore = (value: string): string =>
    value.replace(
      new RegExp(marker + "(\\d+)" + marker, "g"),
      (_, index: string) => fragments[Number(index)]!
    );

  return { save, restore };
}

/** Set aside code before converting prose. Restore it via a callback so
 * replacement metacharacters such as $& in the sample stay literal. */
export function protectCode(
  input: string,
  target: "jira" | "confluence" | "slack"
): { text: string; restore: (value: string) => string } {
  const { save, restore } = stashFragments(input);
  const eol = input.includes("\r\n") ? "\r\n" : "\n";
  const lines = input.split(/\r?\n/);
  const fences = fenceLines(lines);
  const output: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (fences[i] === "open") {
      const start = i;
      while (i < lines.length && fences[i] !== "close") i++;
      if (target === "slack" || i === lines.length) {
        output.push(save(lines.slice(start, i + 1).join(eol)));
      } else {
        const language = line.match(
          /^ {0,3}(?:`{3,}|~{3,})[ \t]*([\w+.-]*)/
        )?.[1];
        const code =
          target === "confluence"
            ? ":language=" + (language || "none")
            : language
              ? ":" + language
              : "";
        output.push(
          save(
            ["{code" + code + "}", ...lines.slice(start + 1, i), "{code}"].join(
              eol
            )
          )
        );
      }
    } else {
      // Parse before converting emphasis. Underscores and balanced parentheses
      // inside a destination belong to the URL, even on an uppercased heading.
      const uppercase = target === "slack" && /^#[ \t]+/.test(line);
      const render = (token: Token): string => {
        if (token.type === "text")
          return uppercase ? token.raw.toUpperCase() : token.raw;
        if (token.type === "codespan")
          return target === "slack"
            ? token.raw
            : "{{" + (token as Tokens.Codespan).text + "}}";
        if (token.type === "link" || token.type === "image") {
          const link = token as Tokens.Link | Tokens.Image;
          if (token.type === "link" && !token.raw.startsWith("["))
            return token.raw;
          const label = link.tokens.map(render).join("");
          const url = link.href;
          if (target === "slack") return "<" + url + "|" + label + ">";
          if (token.type === "image")
            return (
              "!" + url + (target === "confluence" ? "|alt=" + label : "") + "!"
            );
          return "[" + label + "|" + url + "]";
        }
        if (
          token.type === "strong" ||
          token.type === "em" ||
          token.type === "del"
        ) {
          const marker =
            token.type === "strong"
              ? "*"
              : token.type === "em"
                ? "_"
                : target === "slack"
                  ? "~"
                  : "-";
          const body = (token as Tokens.Strong | Tokens.Em | Tokens.Del).tokens
            .map(render)
            .join("");
          return marker + body + marker;
        }
        return token.raw;
      };
      output.push(
        marked.Lexer.lexInline(line)
          .map((token) =>
            token.type === "text" ? token.raw : save(render(token))
          )
          .join("")
      );
    }
  }
  return { text: output.join(eol), restore };
}
