import { scanSql } from "./sql-tokens";

interface Definition {
  name: string;
  sqlName: string;
  fields: string[];
  statement: string;
}

/** Split DDL on structural commas only. A malformed target must never look like a dropped table. */
export function tableDefinitions(sql: string): Definition[] {
  const definitions: Definition[] = [];
  const tokens = scanSql(sql);
  if (tokens.some((t) => t.unclosed))
    throw new Error("Unclosed quote or comment in table definition.");
  let i = 0;
  while (i < tokens.length) {
    const first = tokens[i]!;
    if (
      first.kind === "line" ||
      first.kind === "block" ||
      first.kind === "space" ||
      first.text === ";"
    ) {
      i++;
      continue;
    }
    const begin = first.offset;
    let section = "";
    const fields: string[] = [];
    let depth = 0;
    let name = "";
    let sqlName = "";
    while (i < tokens.length) {
      const t = tokens[i++]!;
      if (t.text === ";") break;
      if (t.kind === "line" || t.kind === "block") {
        section += " ";
        continue;
      }
      if (t.text === "(" && depth++ === 0) {
        if (name)
          throw new Error("Separate CREATE TABLE statements with a semicolon.");
        const matched = section
          .trim()
          .match(
            /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((\w+)|(["'\x60])(\w+)\3|\[(\w+)\])$/i
          );
        if (!matched)
          throw new Error(
            "Provide CREATE TABLE statements with simple table names. Check position " +
              (begin + 1) +
              "."
          );
        sqlName = matched[1]!;
        name = matched[2] ?? matched[4] ?? matched[5]!;
        section = "";
        continue;
      }
      if (t.text === ")" && --depth < 0)
        throw new Error(
          "Unexpected closing parenthesis at position " + (t.offset + 1) + "."
        );
      if ((t.text === "," && depth === 1) || (t.text === ")" && depth === 0)) {
        if (!section.trim())
          throw new Error("Expected a column or constraint in " + name + ".");
        fields.push(section.trim());
        section = "";
        continue;
      }
      section += t.text;
    }
    if (!name || depth !== 0 || !fields.length)
      throw new Error(
        "Expected a complete CREATE TABLE statement at position " +
          (begin + 1) +
          "."
      );
    if (
      section.trim() &&
      !/^(?:ENGINE|DEFAULT\s+CHARSET|CHARSET|COLLATE)\b/i.test(section.trim())
    )
      throw new Error("Unexpected text after the definition of " + name + ".");
    const end = tokens[i - 1]!;
    const statement = sql
      .slice(begin, end.offset + end.text.length)
      .trim()
      .replace(/;?$/, ";");
    definitions.push({ name, sqlName, fields, statement });
  }
  if (sql.trim() && !definitions.length)
    throw new Error("No CREATE TABLE statements found.");
  return definitions;
}
