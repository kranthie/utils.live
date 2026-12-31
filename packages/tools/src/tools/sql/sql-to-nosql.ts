import { scanSql, significantSql } from "./sql-tokens";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("SQL query to convert"),
});
const outputSchema = z.object({
  output: z.string().describe("MongoDB-style query"),
});

/** Translate a deliberately small grammar. Never pass through unparsed SQL in a generated query. */
function execute({
  input,
}: z.infer<typeof inputSchema>): z.infer<typeof outputSchema> {
  const tokens = significantSql(scanSql(input));
  if (tokens.at(-1)?.text === ";") tokens.pop();
  let i = 0;
  function fail(message: string): never {
    const offset = tokens[i]?.offset ?? input.length;
    throw new Error(message + " Check position " + (offset + 1) + ".");
  }
  function take(value: string): boolean {
    if (tokens[i]?.text.toUpperCase() !== value) return false;
    i++;
    return true;
  }
  function expect(value: string): void {
    if (!take(value)) fail("Expected " + value + ".");
  }
  function identifier(): string {
    const name = tokens[i]?.text;
    if (!name || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name) || name === "__proto__")
      fail("Use a simple table or field name.");
    i++;
    return name;
  }
  function number(integer = false): string {
    const text = tokens[i]?.text;
    if (
      !text ||
      !(
        integer
          ? /^(?:0|[1-9]\d*)$/
          : /^(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i
      ).test(text)
    )
      fail(
        integer
          ? "Expected a nonnegative integer."
          : "Expected a number or a single-quoted value."
      );
    if (
      !Number.isFinite(Number(text)) ||
      (Number.isInteger(Number(text)) && !Number.isSafeInteger(Number(text)))
    )
      fail("Use an explicit MongoDB numeric type for this value.");
    i++;
    return text;
  }
  function textValue(): string {
    const token = tokens[i];
    if (!token || !token.text.startsWith("'") || token.unclosed)
      fail("Expected a complete single-quoted string.");
    i++;
    return token.text.slice(1, -1).replaceAll("''", "'");
  }
  function value(): string {
    if (take("TRUE")) return "true";
    if (take("FALSE")) return "false";
    if (take("NULL")) return "null";
    if (tokens[i]?.kind === "string") return JSON.stringify(textValue());
    const sign = take("-") ? "-" : "";
    return sign + number();
  }
  type Entry = [string, string];
  function object(entries: Entry[]): string {
    const seen = new Set<string>();
    const parts = entries.map(([name, v]) => {
      if (seen.has(name)) fail("The field " + name + " appears twice.");
      seen.add(name);
      return JSON.stringify(name) + ": " + v;
    });
    return "{ " + parts.join(", ") + " }";
  }
  function comparison(): Entry {
    const name = identifier();
    if (take("IS")) {
      const negated = take("NOT");
      expect("NULL");
      return [name, negated ? '{ "$ne": null }' : "null"];
    }
    if (take("IN")) {
      expect("(");
      const values = [value()];
      while (take(",")) values.push(value());
      expect(")");
      return [name, '{ "$in": [' + values.join(", ") + "] }"];
    }
    if (take("LIKE")) {
      const pattern = textValue()
        .replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")
        .replaceAll("%", ".*")
        .replaceAll("_", ".");
      return [name, object([["$regex", JSON.stringify("^" + pattern + "$")]])];
    }
    if (take("=")) return [name, value()];
    for (const [op, keyword] of Object.entries({
      ">": "$gt",
      "<": "$lt",
      ">=": "$gte",
      "<=": "$lte",
      "!=": "$ne",
      "<>": "$ne",
    })) {
      if (take(op)) return [name, object([[keyword, value()]])];
    }
    fail("Expected a supported comparison.");
  }
  function andGroup(): string {
    const conditions = [comparison()];
    while (take("AND")) conditions.push(comparison());
    if (new Set(conditions.map(([name]) => name)).size === conditions.length)
      return object(conditions);
    return object([
      ["$and", "[" + conditions.map((pair) => object([pair])).join(", ") + "]"],
    ]);
  }
  function filter(): string {
    if (!take("WHERE")) return "{}";
    const groups = [andGroup()];
    while (take("OR")) groups.push(andGroup());
    return groups.length === 1
      ? groups[0]!
      : object([["$or", "[" + groups.join(", ") + "]"]]);
  }
  function done(output: string): z.infer<typeof outputSchema> {
    if (i !== tokens.length)
      fail(
        "Unsupported clause. Convert a single statement without joins, aliases or subqueries."
      );
    return { output };
  }
  if (take("SELECT")) {
    let projection = "";
    if (!take("*")) {
      const fields: Entry[] = [];
      do {
        fields.push([identifier(), "1"]);
      } while (take(","));
      if (!fields.some(([name]) => name === "_id")) fields.push(["_id", "0"]);
      projection = ", " + object(fields);
    }
    expect("FROM");
    const name = identifier();
    let result = "db." + name + ".find(" + filter() + projection + ")";
    if (take("ORDER")) {
      expect("BY");
      const order: Entry[] = [];
      do {
        const field = identifier();
        const descending = take("DESC");
        if (!descending) take("ASC");
        order.push([field, descending ? "-1" : "1"]);
      } while (take(","));
      result += ".sort(" + object(order) + ")";
    }
    const limit = take("LIMIT") ? number(true) : undefined;
    if (limit === "0")
      fail("MongoDB limit(0) means unlimited. Choose a positive limit.");
    if (take("OFFSET")) result += ".skip(" + number(true) + ")";
    if (limit) result += ".limit(" + limit + ")";
    return done(result);
  }
  if (take("INSERT")) {
    expect("INTO");
    const name = identifier();
    expect("(");
    const names = [identifier()];
    while (take(",")) names.push(identifier());
    expect(")");
    expect("VALUES");
    const documents: string[] = [];
    do {
      expect("(");
      const entries: Entry[] = names.map((field, index) => {
        if (index) expect(",");
        return [field, value()];
      });
      expect(")");
      documents.push(object(entries));
    } while (take(","));
    return done(
      "db." +
        name +
        (documents.length === 1
          ? ".insertOne(" + documents[0] + ")"
          : ".insertMany([" + documents.join(", ") + "])")
    );
  }
  if (take("UPDATE")) {
    const name = identifier();
    expect("SET");
    const updates: Entry[] = [];
    do {
      const field = identifier();
      expect("=");
      updates.push([field, value()]);
    } while (take(","));
    return done(
      "db." +
        name +
        ".updateMany(" +
        filter() +
        ", " +
        object([["$set", object(updates)]]) +
        ")"
    );
  }
  if (take("DELETE")) {
    expect("FROM");
    const name = identifier();
    return done("db." + name + ".deleteMany(" + filter() + ")");
  }
  fail("Expected SELECT, INSERT, UPDATE or DELETE.");
}

export const sqlToNosql = defineTool({
  meta: {
    id: "sql/sql-to-nosql",
    name: "SQL to NoSQL",
    description:
      "Free online SQL to NoSQL converter — transform SQL SELECT queries into MongoDB-style find, sort, and limit query syntax instantly in your browser. No data is stored.",
    category: "sql",
    subgroup: "SQL Core",
    tier: ToolTier.CLIENT,
    keywords: ["sql", "nosql", "mongodb", "convert", "query"],
    ui: { inputLanguage: "sql", outputLanguage: "javascript" },
    examples: [
      {
        title: "SELECT to MongoDB Find",
        description:
          "Convert a SQL SELECT with WHERE clause to MongoDB query syntax",
        input:
          "SELECT name, email FROM users WHERE age > 25 AND active = true ORDER BY name ASC LIMIT 10",
        output:
          'db.users.find({ "age": { "$gt": 25 }, "active": true }, { "name": 1, "email": 1, "_id": 0 }).sort({ "name": 1 }).limit(10)',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
