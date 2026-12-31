export interface SqlToken {
  kind: "space" | "line" | "block" | "quoted" | "string" | "code";
  text: string;
  offset: number;
  unclosed?: boolean;
}

/** Lexical boundaries shared by layout tools and structural checks. This is not a dialect parser. */
export function scanSql(sql: string): SqlToken[] {
  const tokens: SqlToken[] = [];
  const word =
    /\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|(?:[:@]|@@)?[\p{L}_][\p{L}\p{N}_$]*|\$\d+|::|->>?|#>>?|<=>|=>|[!<>:]?=|<>|\|\||&&|\?\?|\?&|\?\||@>|<@|<<|>>|./uy;
  const dollar = /\$(?:[a-z_][a-z_0-9]*)?\$/iy;
  let i = 0;
  while (i < sql.length) {
    const offset = i;
    const ch = sql[i]!;
    let kind: SqlToken["kind"] = "code";
    let unclosed = false;
    dollar.lastIndex = i;
    const tag = ch === "$" ? dollar.exec(sql)?.[0] : undefined;
    if (sql.startsWith("--", i)) {
      kind = "line";
      i += 2;
      while (i < sql.length && !/[\r\n]/.test(sql[i]!)) i++;
    } else if (sql.startsWith("/*", i)) {
      kind = "block";
      i += 2;
      let depth = 1;
      while (i < sql.length && depth) {
        if (sql.startsWith("/*", i)) {
          depth++;
          i += 2;
        } else if (sql.startsWith("*/", i)) {
          depth--;
          i += 2;
        } else i++;
      }
      unclosed = depth !== 0;
    } else if (tag) {
      kind = "string";
      const close = sql.indexOf(tag, i + tag.length);
      unclosed = close === -1;
      i = unclosed ? sql.length : close + tag.length;
    } else if (
      ch === "'" ||
      ch === '"' ||
      ch === "\x60" ||
      ch === "[" ||
      (/[eEnNbBxX]/.test(ch) && sql[i + 1] === "'")
    ) {
      const prefixed = sql[i + 1] === "'" && /[eEnNbBxX]/.test(ch);
      if (prefixed) i++;
      const delimiter = ch === "[" ? "]" : sql[i]!;
      const escaped = prefixed && ch.toUpperCase() === "E";
      kind = delimiter === "'" ? "string" : "quoted";
      unclosed = true;
      i++;
      while (i < sql.length) {
        if (escaped && sql[i] === "\\" && i + 1 < sql.length) i += 2;
        else if (sql[i] !== delimiter) i++;
        else if (sql[i + 1] === delimiter) i += 2;
        else {
          i++;
          unclosed = false;
          break;
        }
      }
    } else {
      word.lastIndex = i;
      const token = word.exec(sql)?.[0] ?? ch;
      if (/\s/.test(ch)) kind = "space";
      i += token.length;
    }
    tokens.push({
      kind,
      text: sql.slice(offset, i),
      offset,
      ...(unclosed ? { unclosed } : {}),
    });
  }
  return tokens;
}

/** Keep offsets stable so diagnostics and clause slices point into the original SQL. */
export function maskSql(tokens: SqlToken[]): string {
  return tokens
    .map((t) =>
      t.kind === "code" || t.kind === "space"
        ? t.text
        : t.text.replace(
            /[^\r\n]/g,
            t.kind === "line" || t.kind === "block" ? " " : "_"
          )
    )
    .join("");
}

export function significantSql(tokens: SqlToken[]): SqlToken[] {
  return tokens.filter(
    (t) => t.kind !== "space" && t.kind !== "line" && t.kind !== "block"
  );
}
