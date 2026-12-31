import { scanSql } from "./sql-tokens";

/** Lay out structural whitespace without changing quoted data. */
export function sqlStatement(sql: string): string {
  const tokens = scanSql(sql);
  let text = "";
  let space = false;
  let finished = false;
  for (const t of tokens) {
    if (t.unclosed)
      throw new Error(
        "Unclosed quoted text or comment at position " + (t.offset + 1) + "."
      );
    if (["space", "line", "block"].includes(t.kind)) {
      space = true;
      continue;
    }
    if (t.text === ";") {
      finished = true;
      continue;
    }
    if (finished) throw new Error("Inspect one SQL statement at a time.");
    if (text && space) text += " ";
    text += t.text;
    space = false;
  }
  if (!text) throw new Error("No SQL statement found.");
  return text;
}

function topLevel(sql: string): string {
  let depth = 0;
  return scanSql(sql)
    .map((t) => {
      if (t.text === "(") depth++;
      const masked = depth || t.kind === "string" || t.kind === "quoted";
      if (t.text === ")") depth--;
      return masked ? "_".repeat(t.text.length) : t.text;
    })
    .join("");
}

export function splitExpressions(sql: string): string[] {
  const items: string[] = [];
  let offset = 0;
  for (const comma of topLevel(sql).matchAll(/,/g)) {
    items.push(sql.slice(offset, comma.index).trim());
    offset = comma.index + 1;
  }
  items.push(sql.slice(offset).trim());
  return items;
}

interface SelectInfo {
  type: "SELECT";
  columns: string[];
  table?: string;
  joins?: { type: string; table: string; condition: string }[];
  where?: string;
  groupBy?: string[];
  having?: string;
  orderBy?: string[];
  limit?: number;
  offset?: number;
}

/** Clause offsets are measured on a same-length mask, then read from the source SQL. */
export function inspectSelect(sql: string): SelectInfo {
  const mask = topLevel(sql);
  const clauses = [
    ...mask.matchAll(
      /\b(SELECT|FROM|(?:(?:LEFT|RIGHT|FULL)(?: OUTER)? |(?:INNER|CROSS) )?JOIN|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|OFFSET)\b/gi
    ),
  ];
  const info: SelectInfo = { type: "SELECT", columns: [] };
  for (const [i, clause] of clauses.entries()) {
    const keyword = clause[0].toUpperCase();
    const start = clause.index + clause[0].length;
    const end = clauses[i + 1]?.index ?? sql.length;
    const body = sql.slice(start, end).trim();
    const masked = mask.slice(start, end).trim();
    if (keyword === "SELECT") info.columns = splitExpressions(body);
    else if (keyword === "FROM")
      info.table = body.slice(0, masked.split(" ")[0]!.length);
    else if (keyword.endsWith("JOIN")) {
      const on = masked.match(/\s+ON\s+/i);
      const table = body.slice(0, masked.split(" ")[0]!.length);
      const condition = on ? body.slice(on.index! + on[0].length) : "";
      (info.joins ??= []).push({
        type: keyword.slice(0, -4).trim() || "INNER",
        table,
        condition,
      });
    } else if (keyword === "WHERE") info.where = body;
    else if (keyword === "GROUP BY") info.groupBy = splitExpressions(body);
    else if (keyword === "HAVING") info.having = body;
    else if (keyword === "ORDER BY") info.orderBy = splitExpressions(body);
    else if (keyword === "LIMIT" && /^\d+$/.test(body))
      info.limit = Number(body);
    else if (keyword === "OFFSET" && /^\d+$/.test(body))
      info.offset = Number(body);
  }
  return info;
}
