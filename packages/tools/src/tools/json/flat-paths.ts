import { z } from "zod";
import { JSON_INVALID_PATH, LIMIT_SIZE } from "../../core/error-codes";
import { createToolError } from "../../core/errors";

export const delimiterSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[^[\]]+$/)
  .default(".")
  .describe(
    "Separator between object keys. Brackets are reserved for indexes and quoted names."
  );

/** Quote empty names, brackets and potential delimiter boundaries. For example,
 * user["first.name"] and user.first.name must never produce the same path.
 */
export function appendName(
  prefix: string,
  key: string,
  delimiter: string
): string {
  if (!key || key.includes(delimiter[0]!) || /[[\]]/.test(key)) {
    return prefix + "[" + JSON.stringify(key) + "]";
  }
  return prefix ? prefix + delimiter + key : key;
}

export function parseFlatPath(
  path: string,
  delimiter: string
): (string | number)[] {
  const keys: (string | number)[] = [];
  let offset = 0;
  function invalid(): never {
    throw createToolError({
      code: JSON_INVALID_PATH,
      message: `Invalid path ${JSON.stringify(path)} at character ${offset + 1}. Use a name, [0] or a quoted name such as ["first.name"].`,
    });
  }

  const bracket =
    /\[(?:(0|[1-9]\d*)|("(?:[^"\\]|\\.)*")|([^"[\]\d+-][^"[\]]*))\]/y;
  while (offset < path.length) {
    if (keys.length >= 256) {
      throw createToolError({
        code: LIMIT_SIZE,
        message: "This path exceeds 256 levels. Choose a shallower path.",
      });
    }
    if (path[offset] === "[") {
      bracket.lastIndex = offset;
      const match = bracket.exec(path);
      if (!match) invalid();
      if (match[1] !== undefined) {
        const index = Number(match[1]);
        if (!Number.isSafeInteger(index)) invalid();
        keys.push(index);
      } else if (match[2] !== undefined) {
        try {
          keys.push(JSON.parse(match[2]) as string);
        } catch {
          invalid();
        }
      } else {
        // Accept the original unquoted bracket notation, e.g. user[name].
        keys.push(match[3]!);
      }
      offset = bracket.lastIndex;
    } else {
      if (offset) {
        if (!path.startsWith(delimiter, offset)) invalid();
        offset += delimiter.length;
      }
      const start = offset;
      while (
        offset < path.length &&
        path[offset] !== "[" &&
        path[offset] !== "]" &&
        !path.startsWith(delimiter, offset)
      ) {
        offset++;
      }
      if (start === offset) invalid();
      keys.push(path.slice(start, offset));
    }
  }
  return keys;
}
