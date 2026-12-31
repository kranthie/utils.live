import yaml from "js-yaml";
import { sameDecimal } from "../json/decimal";
import { createToolError } from "../../core/errors";
import { INPUT_INVALID_FORMAT, YAML_PARSE_ERROR } from "../../core/error-codes";
import { ToolExecutionError } from "../../types/error";

/** Check at the parser's scalar boundary. A walk after parsing is too late for
 * numeric mapping keys, which have already become rounded property names. */
function guardedOptions(where: string): yaml.LoadOptions {
  const starts: number[] = [];
  return {
    listener(event, state) {
      if (event === "open") {
        starts.push(state.position);
        return;
      }
      const start = starts.pop() ?? state.position;
      if (state.kind !== "scalar") return;
      const value: unknown = state.result;
      if (typeof value !== "number") return;
      // Ignore leading YAML tags or anchors. A scalar may also be visited
      // twice when it is the only value in a sequence item.
      const token = state.input
        .slice(start, state.position)
        .trim()
        .split(/\s+/)
        .at(-1)!
        .replace(/^['"]|['"]$/g, "")
        .replace(/_/g, "")
        .replace(/^\+/, "");
      if (Number.isFinite(value)) {
        const roundedInteger =
          Number.isInteger(value) && !Number.isSafeInteger(value);
        const roundedDecimal =
          /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(token) &&
          !sameDecimal(token, String(value));
        if (!roundedInteger && !roundedDecimal) return;
      } else if (/^-?\.(?:inf|nan)$/i.test(token)) {
        // Explicit .inf / .nan are legitimate YAML values. The JSON
        // exporter checks those separately from numerical overflow.
        return;
      }
      throw createToolError({
        code: INPUT_INVALID_FORMAT,
        message:
          "A number" +
          where +
          " cannot be represented exactly. Quote the number in the YAML to preserve every digit.",
      });
    },
  };
}

function parseError(err: unknown, where: string): never {
  if (err instanceof ToolExecutionError) throw err;
  throw createToolError({
    code: YAML_PARSE_ERROR,
    message:
      "Invalid YAML" +
      where +
      ": " +
      (err instanceof Error ? err.message : "Parse error"),
  });
}

export function loadYaml(source: string, side?: "first" | "second"): unknown {
  const where = side ? " in " + side + " input" : "";
  try {
    return yaml.load(source, guardedOptions(where));
  } catch (err) {
    parseError(err, where);
  }
}

export function loadDocuments(source: string): unknown[] {
  try {
    return yaml.loadAll(source, null, guardedOptions(""));
  } catch (err) {
    parseError(err, "");
  }
}
