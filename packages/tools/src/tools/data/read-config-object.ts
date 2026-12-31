import type { Node } from "jsonc-parser";
import { parseSourceTree } from "../json/parse-source-tree";
import { sameDecimal } from "../json/decimal";

/** Configuration writers otherwise inherit JSON.parse's silent rounding and last-key wins. */
export function readConfigObject(
  input: string,
  format: "INI" | "TOML"
): Record<string, unknown> {
  const root = parseSourceTree(input, 100_000);
  if (root.type !== "object")
    throw new Error(format + " requires an object at the root level");
  function convert(node: Node, path: string): unknown {
    if (node.type === "null" && format === "TOML") {
      throw new Error(
        `TOML has no null value at ${path}. Remove that field or choose an explicit replacement.`
      );
    }
    if (
      node.type === "array" &&
      format === "INI" &&
      (!node.children?.length ||
        node.children.some(
          (item) => item.type === "array" || item.type === "object"
        ))
    ) {
      throw new Error(
        "INI can only write nonempty lists of scalar values. Check " +
          path +
          "."
      );
    }
    if (node.type === "array")
      return (node.children ?? []).map((child, i) =>
        convert(child, `${path}[${i}]`)
      );
    if (node.type === "object") {
      const names = new Set<string>();
      return Object.fromEntries(
        (node.children ?? []).map((member) => {
          const [key, child] = member.children!;
          const name = key!.value as string;
          const next = path + "[" + JSON.stringify(name) + "]";
          if (names.has(name))
            throw new Error(
              `Duplicate property at ${next}. Choose a single value before exporting.`
            );
          names.add(name);
          return [name, convert(child!, next)];
        })
      );
    }
    if (node.type === "number") {
      const token = input.slice(node.offset, node.offset + node.length);
      if (format === "INI") return token;
      if (/^-?\d+$/.test(token) && !Number.isSafeInteger(node.value)) {
        if (token.length <= 20) {
          const value = BigInt(token);
          if (value >= -(1n << 63n) && value < 1n << 63n) return value;
        }
        throw new Error(
          `Integer at ${path} is outside the signed 64-bit range. Quote it to keep the digits as text.`
        );
      }
      if (
        !Number.isFinite(node.value) ||
        !sameDecimal(token, String(node.value))
      ) {
        throw new Error(
          `Number at ${path} would lose precision. Quote it to preserve the original digits.`
        );
      }
    }
    return node.value;
  }

  return convert(root, "$") as Record<string, unknown>;
}
