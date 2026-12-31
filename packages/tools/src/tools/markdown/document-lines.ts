type FenceLine = "open" | "content" | "close" | undefined;

/** Classify fenced lines without interpreting shorter markers inside examples. */
export function fenceLines(lines: string[]): FenceLine[] {
  let fence = "";
  return lines.map((line): FenceLine => {
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    const marker = match?.[1];
    const info = match?.[2] ?? "";
    if (fence) {
      if (marker && marker.startsWith(fence) && !info.trim()) {
        fence = "";
        return "close";
      }
      return "content";
    }
    if (marker && !(marker[0] === "`" && info.includes("`"))) {
      fence = marker;
      return "open";
    }
    return undefined;
  });
}

/** Only exact delimiter lines at the start of a document can open metadata. */
export function splitFrontmatter(
  input: string
): { yaml: string; content: string } | undefined {
  const opening = /^(?:\uFEFF)?---[ \t]*\r?\n/.exec(input);
  if (!opening) return;
  const rest = input.slice(opening[0].length);
  const closing = /^---[ \t]*(?:\r?\n|$)/m.exec(rest);
  if (!closing) return;
  return {
    yaml: rest.slice(0, closing.index),
    content: rest.slice(closing.index + closing[0].length),
  };
}

/** Rules can surround ordinary prose too. Only skip a header with YAML
 * mapping syntax or an empty/comment-only header when reading Markdown. */
export function markdownContent(input: string): string {
  const header = splitFrontmatter(input);
  if (!header) return input;
  const fields = header.yaml.replace(/^[ \t]*#.*$/gm, "").trim();
  return !fields ||
    /^(?:[^\s#][^\n]*?:[ \t\r\n]|[^\s#][^\n]*?:$|\{)/m.test(fields)
    ? header.content
    : input;
}

/** Keep the original line coordinates in diagnostics after skipping YAML. */
export function markdownSource(input: string): {
  lines: string[];
  offset: number;
} {
  const body = markdownContent(input);
  return {
    lines: body.split(/\r?\n/),
    offset:
      input.slice(0, input.length - body.length).match(/\n/g)?.length ?? 0,
  };
}
