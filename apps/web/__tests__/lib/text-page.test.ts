import { expect, it } from "vitest";
import { textPage } from "@/lib/tools/text-page";

it("keeps small results intact, including empty and whitespace-only text", () => {
  for (const text of ["", "  ", "a\nb\n", "---\r\n\r\n", "a".repeat(32768)]) {
    expect(textPage(text, 99)).toEqual({ part: 0, count: 1, text });
  }
});

it("splits near complete lines and preserves CRLF, surrogate pairs and long strings", () => {
  const row = "first".repeat(6500) + "\r\n";
  const block = "x".repeat(32767);
  const value = block + "🧑‍💻" + block + "z".repeat(15000) + "\r\n";
  const mixed = block + "\r\n" + block + "🟢" + row.repeat(5) + "end";
  expect(textPage(row.repeat(3), 0).text).toBe(row);
  for (const text of [
    value,
    mixed,
    block + "🟢",
    block + "\r\n",
    row.repeat(5),
    "💻".repeat(65000),
    "a".repeat(150000),
  ]) {
    const { count } = textPage(text, 0);
    const parts = Array.from(
      { length: count },
      (_, index) => textPage(text, index).text
    );
    expect(parts.join("")).toBe(text);
    expect(parts.every((p) => p.length > 0 && p.length <= 33792)).toBe(true);
    expect(
      parts.some((p) => /^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/u.test(p))
    ).toBe(false);
    expect(parts.slice(0, -1).some((p) => p.endsWith("\r"))).toBe(false);
    expect(textPage(text, -1).text).toBe(parts[0]);
    expect(textPage(text, count + 3).text).toBe(parts.at(-1));
  }
});
