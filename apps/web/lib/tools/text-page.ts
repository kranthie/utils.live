// Avoid creating a full DOM text control for a multi-megabyte result while
// the syntax editor is starting. Each boundary depends only on the source and
// the requested index so reading pages in either direction is lossless.
const windowSize = 32 * 1024;

function boundary(value: string, index: number): number {
  const offset = index * windowSize;
  if (offset <= 0) return 0;
  if (offset >= value.length) return value.length;
  // Prefer a complete line near the ideal split without scanning a long line.
  const nearby = value.slice(offset - 1024, offset);
  const newline = nearby.lastIndexOf("\n");
  if (newline !== -1) return offset - nearby.length + newline + 1;
  if (
    (value[offset - 1] === "\r" && value[offset] === "\n") ||
    (value.codePointAt(offset - 1) ?? 0) > 0xffff
  )
    return offset - 1;
  return offset;
}

export function textPage(
  value: string,
  requested: number
): { part: number; count: number; text: string } {
  const count = Math.max(1, Math.ceil(value.length / windowSize));
  const part = Math.max(0, Math.min(requested, count - 1));
  const text =
    count === 1
      ? value
      : value.slice(boundary(value, part), boundary(value, part + 1));
  return { part, count, text };
}
