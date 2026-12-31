import { z } from "zod";

export const insertDialect = z
  .enum(["standard", "mysql", "postgresql", "sqlite"])
  .default("standard")
  .describe("SQL dialect");
type Dialect = z.infer<typeof insertDialect>;

const reserved =
  /^(?:all|and|as|asc|by|case|check|column|constraint|create|database|default|delete|desc|distinct|drop|end|false|foreign|from|group|having|in|index|insert|into|join|key|limit|not|null|offset|on|or|order|primary|references|returning|schema|select|set|table|true|union|unique|update|user|values|where|with)$/i;

export function insertName(
  name: string,
  dialect: Dialect,
  forceQuotes = false
): string {
  if (!name.trim() || name.includes("\0"))
    throw new Error(
      "Use nonempty table and column names without NUL characters."
    );
  if (dialect === "mysql")
    return "\x60" + name.replaceAll("\x60", "\x60\x60") + "\x60";
  if (
    !forceQuotes &&
    dialect !== "postgresql" &&
    /^[a-z_][a-z_0-9]*$/i.test(name) &&
    !reserved.test(name)
  )
    return name;
  return '"' + name.replaceAll('"', '""') + '"';
}

export function insertTable(table: string, dialect: Dialect): string {
  return table
    .split(".")
    .map((part) => insertName(part.trim(), dialect))
    .join(".");
}

export function insertString(text: string, dialect: Dialect): string {
  if (text.includes("\0"))
    throw new Error(
      "A text value contains NUL. Encode it before creating SQL literals."
    );
  const value = dialect === "mysql" ? text.replaceAll("\\", "\\\\") : text;
  return "'" + value.replaceAll("'", "''") + "'";
}
