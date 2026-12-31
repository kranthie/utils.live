/** Keep quoted arguments, block strings and comments separate from structural punctuation. */
export function layoutGraphql(source: string, indent = 0): string {
  const tokens =
    /\s+|#[^\r\n]*|"""(?:\\[\s\S]|(?!""")[^\\])*"""|"(?:\\[^\r\n]|[^"\\\r\n])*"|[^\s#"{}():,[\]]+|./gy;
  const stack: string[] = [];
  const lines: string[] = [];
  let line = "",
    previous = "",
    gap = false,
    depth = 0;
  function flush(): void {
    if (line) lines.push(" ".repeat(indent * depth) + line);
    line = "";
    gap = false;
  }
  for (const match of source.matchAll(tokens)) {
    const item = match[0];
    if (/^\s/.test(item)) {
      gap = true;
      continue;
    }
    if (item === '"')
      throw new Error(
        "Unclosed GraphQL string near character " + (match.index + 1) + "."
      );
    if (item.startsWith("#")) {
      if (indent) {
        line += (line ? " " : "") + item;
        flush();
      }
      gap = true;
      continue;
    }
    if (["(", "{", "["].includes(item)) stack.push(item);
    if (stack.length > 256)
      throw new Error(
        "GraphQL nesting exceeds 256 levels. Select a smaller operation or fragment."
      );
    const close = [")", "}", "]"].indexOf(item);
    if (close >= 0 && stack.pop() !== ["(", "{", "["][close])
      throw new Error(
        "Mismatched GraphQL delimiter " +
          item +
          " near character " +
          (match.index + 1) +
          "."
      );
    if (indent && item === "}") {
      flush();
      depth--;
      line = "}";
      flush();
    } else if (indent && item === "{") {
      line += (line ? " " : "") + "{";
      flush();
      depth++;
    } else {
      if (
        gap &&
        line &&
        (indent ||
          (!/^[{}():,[\]]$/.test(item) && !/^[{}():,[\]]$/.test(previous)))
      )
        line += " ";
      line += item;
    }
    previous = item;
    gap = false;
  }
  if (stack.length)
    throw new Error(
      "Unclosed GraphQL group beginning with " + stack[stack.length - 1] + "."
    );
  flush();
  return lines.join("\n");
}
