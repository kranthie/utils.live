interface EnvEntry {
  key: string;
  value: string;
  quoted: boolean;
  line: number;
}

export function readEnv(text: string): {
  entries: EnvEntry[];
  comments: number;
  errors: string[];
} {
  const entries: EnvEntry[] = [];
  const errors: string[] = [];
  let comments = 0;
  const lines = text.split(/\r\n?|\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trimStart();
    if (!line) continue;
    if (line.startsWith("#")) {
      comments++;
      continue;
    }
    const number = i + 1;
    const prefix = "Line " + number + ": ";
    const eq = line.indexOf("=");
    if (eq < 0) {
      errors.push(prefix + "Missing '=' sign");
      continue;
    }
    const key = line
      .slice(0, eq)
      .replace(/^export\s+/, "")
      .trim();
    if (!key) {
      errors.push(prefix + "Empty key name");
      continue;
    }
    let value = line.slice(eq + 1).trimStart();
    const quote = value[0];
    const quoted = quote === "'" || quote === '"' || quote === "\x60";
    if (quoted) {
      // Quoted values may span physical lines. Comments only begin after the closing quote.
      let cursor = 1;
      const parts: string[] = [];
      let closed = false;
      while (i < lines.length) {
        let end = cursor;
        while (end < value.length && value[end] !== quote)
          end += value[end] === "\\" ? 2 : 1;
        parts.push(value.slice(cursor, end));
        if (end < value.length) {
          closed = true;
          if (!/^\s*(?:#.*)?$/.test(value.slice(end + 1)))
            errors.push(prefix + "Unexpected text after a quoted value");
          break;
        }
        value = lines[++i] ?? "";
        cursor = 0;
      }
      if (!closed) errors.push(prefix + "Mismatched quotes");
      value = parts.join("\n");
    } else {
      value = value.replace(/(?:^|\s)#.*$/, "").trimEnd();
    }
    entries.push({ key, value, quoted, line: number });
  }
  return { entries, comments, errors };
}
