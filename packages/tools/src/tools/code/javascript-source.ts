import {
  parse,
  type AnyNode,
  type Token,
  type Comment,
  type Program,
} from "acorn";

interface Parsed {
  program: Program;
  tokens: Token[];
  comments: Comment[];
  inserted: Set<number>;
}

/** Parse without running user code. Acorn reports implicit statement boundaries. */
export function parseJavaScript(source: string): Parsed {
  try {
    return parseSource(source, "module");
  } catch (moduleError) {
    // Classic scripts may use non-strict constructs that modules reject.
    try {
      return parseSource(source, "script");
    } catch {
      throw moduleError;
    }
  }
}

function parseSource(source: string, sourceType: "module" | "script"): Parsed {
  const tokens: Token[] = [];
  const comments: Comment[] = [];
  const inserted = new Set<number>();
  const program = parse(source, {
    ecmaVersion: "latest",
    sourceType,
    locations: true,
    allowReturnOutsideFunction: true,
    allowHashBang: true,
    onToken: tokens,
    onComment: comments,
    onInsertedSemicolon: (end) => inserted.add(end),
  });
  tokens.pop(); // EOF
  return { program, tokens, comments, inserted };
}

/** Carry an enclosing scope down the syntax tree, including anonymous functions. */
export function walkJavaScript<T>(
  program: Program,
  root: T,
  visit: (node: AnyNode, parent: AnyNode | undefined, scope: T) => T
): void {
  function walk(node: AnyNode, parent: AnyNode | undefined, scope: T): void {
    const nested = visit(node, parent, scope);
    for (const value of Object.values(node) as unknown[]) {
      const children: unknown[] = Array.isArray(value) ? value : [value];
      for (const child of children) {
        if (
          typeof child === "object" &&
          child &&
          "type" in child &&
          "start" in child
        ) {
          walk(child as AnyNode, node, nested);
        }
      }
    }
  }
  walk(program, undefined, root);
}

export function minifyJavaScript(source: string): string {
  const { tokens, inserted, comments } = parseJavaScript(source);
  const pieces: string[] = [];
  if (source.startsWith("#!") && comments.length)
    pieces.push(source.slice(0, comments[0]!.end), "\n");
  let last = "";
  for (const [i, token] of tokens.entries()) {
    const raw = source.slice(token.start, token.end);
    const previous = tokens[i - 1];
    if (previous && previous.end < token.start) {
      if (inserted.has(previous.end) && raw !== "}") pieces.push(";");
      else if (
        (/[\w$\\\p{ID_Continue}]$/u.test(last) &&
          /^[\w$\\\p{ID_Continue}]/u.test(raw)) ||
        (previous.type.label === "regexp" &&
          /^[\w$\p{ID_Continue}]/u.test(raw)) ||
        (previous.type.label === "num" && raw.startsWith(".")) ||
        // In a classic script, joining < !-- or <! -- can comment out the rest of a line.
        (last === "<" && raw === "!") ||
        (last === "!" && raw === "--") ||
        /^(?:\+\+|--|\*\*|\/\/|\/\*|<<|>>|=>|&&|\|\||\?\?|\?\.|[+\-*/%<>=!&|^]=)$/.test(
          last.slice(-1) + raw[0]
        )
      )
        pieces.push(" ");
    }
    pieces.push(raw);
    last = raw;
  }
  const output = pieces.join("");
  parseJavaScript(output);
  return output;
}

export function formatJavaScript(
  source: string,
  indent: number,
  semicolons: boolean
): string {
  const { program, tokens, comments, inserted } = parseJavaScript(source);
  const opens = new Set<number>();
  const closes = new Set<number>();
  const forHeaders: [number, number][] = [];
  const switchHeaders: number[] = [];
  walkJavaScript(program, undefined, (node) => {
    if (node.type === "BlockStatement" || node.type === "ClassBody") {
      opens.add(node.start);
      closes.add(node.end - 1);
    } else if (node.type === "SwitchStatement") {
      switchHeaders.push(node.discriminant.end);
      closes.add(node.end - 1);
    } else if (node.type === "ForStatement")
      forHeaders.push([node.start, node.body.start]);
    return undefined;
  });

  const pieces: string[] = [];
  // Find the first actual opening brace after each switch expression.
  let switchIndex = 0;
  switchHeaders.sort((a, b) => a - b);
  for (const t of tokens) {
    if (switchIndex >= switchHeaders.length) break;
    if (t.type.label === "{" && t.start >= switchHeaders[switchIndex]!) {
      opens.add(t.start);
      switchIndex++;
    }
  }
  const items = [...tokens, ...comments].sort((a, b) => a.start - b.start);
  let level = 0;
  let end = 0;
  let breakLine = false;
  let header = 0;
  for (const item of items) {
    const text = source.slice(item.start, item.end);
    const gap = source.slice(end, item.start);
    const close = closes.has(item.start);
    const open = opens.has(item.start);
    const comment = typeof item.type === "string";
    if (close) level--;
    if (pieces.length) {
      if (
        close ||
        /[\r\n\u2028\u2029]/.test(gap) ||
        (breakLine && !comment && !/^(?:[;,)]|\.|\?\.)$/.test(text))
      ) {
        pieces.push("\n", " ".repeat(level * indent));
      } else if (gap || open || comment) pieces.push(" ");
    }
    pieces.push(text);
    if (open) level++;
    if (semicolons && inserted.has(item.end)) pieces.push(";");
    while (header < forHeaders.length && item.start >= forHeaders[header]![1])
      header++;
    const inHeader =
      header < forHeaders.length && item.start >= forHeaders[header]![0];
    breakLine =
      open ||
      close ||
      inserted.has(item.end) ||
      (typeof item.type !== "string" && item.type.label === ";" && !inHeader) ||
      item.type === "Line";
    end = item.end;
  }
  const output = pieces.join("");
  parseJavaScript(output);
  return output;
}
