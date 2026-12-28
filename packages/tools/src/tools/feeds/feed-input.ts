import { z } from "zod";

// Existing integrations send a JSON string. Publish the array schema so
// the workspace can also edit rows and paste complete lists.
export function feedRows<T extends z.ZodType>(
  row: T
): z.ZodType<Array<z.output<T>>> {
  return z
    .preprocess((raw, context) => {
      if (typeof raw !== "string") return raw;
      if (!raw.trim()) return [];
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        context.addIssue({
          code: "custom",
          message: "Enter a JSON array of objects.",
        });
        return z.NEVER;
      }
    }, z.array(row))
    .default([]);
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function cdata(value: string): string {
  return "<![CDATA[" + value.replaceAll("]]>", "]]]]><![CDATA[>") + "]]>";
}
