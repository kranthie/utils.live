import { visit } from "jsonc-parser";
import { sameDecimal } from "../json/decimal";

/** Check already validated JSON before embedding it in a language that
 * would silently replace repeated keys or round numeric literals. */
export function checkJsonFields(
  source: string,
  label: string,
  target: "javascript" | "python" | "literal" = "javascript"
): { hasPrototypeKey: boolean } {
  let hasPrototypeKey = false;
  const stack: Set<string>[] = [];
  visit(source, {
    onObjectBegin: () => {
      stack.push(new Set());
    },
    onObjectEnd: () => {
      stack.pop();
    },
    onObjectProperty: (key, _offset, _length, line) => {
      if (key === "__proto__") hasPrototypeKey = true;
      const names = stack.at(-1)!;
      if (names.has(key))
        throw new Error(
          "Duplicate field " +
            key +
            " in " +
            label +
            " on line " +
            (line + 1) +
            "."
        );
      names.add(key);
    },
    onLiteralValue: (value: unknown, offset, length, line) => {
      if (typeof value !== "number" || target === "literal") return;
      const token = source.slice(offset, offset + length);
      if (target === "python" && /^-?\d+$/.test(token)) return;
      if (
        !Number.isFinite(value) ||
        (Number.isInteger(value) && !Number.isSafeInteger(value)) ||
        !sameDecimal(token, String(value))
      )
        throw new Error(
          "Quote the large number or precise decimal in " +
            label +
            " on line " +
            (line + 1) +
            " to preserve its digits."
        );
    },
  });
  return { hasPrototypeKey };
}
