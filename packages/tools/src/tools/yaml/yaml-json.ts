import { createToolError } from "../../core/errors";
import { INPUT_INVALID_FORMAT } from "../../core/error-codes";

/** A YAML document may be empty or use numeric scalars that JSON.stringify
 * would silently round or turn into null. Leave quoted identifiers alone.
 */
export function yamlJson(document: unknown, indent: number): string {
  return JSON.stringify(
    document ?? null,
    (key, value: unknown) => {
      if (
        typeof value === "number" &&
        (!Number.isFinite(value) ||
          (Number.isInteger(value) && !Number.isSafeInteger(value)))
      ) {
        const where = key ? ` at key or index ${JSON.stringify(key)}` : "";
        throw createToolError({
          code: INPUT_INVALID_FORMAT,
          message: `Cannot export the number${where} safely. Quote large integers and non-finite values in the YAML to keep them as text.`,
        });
      }
      return value;
    },
    indent
  );
}
