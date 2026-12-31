import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  csvToSqlInsert,
  jsonToSqlInsert,
  sqlFormatter,
  sqlDiff,
  sqlValidator,
  sqlMinify,
  sqlEscape,
  sqlQueryBuilder,
  sqlParser,
  sqlExplainer,
  sqlToJsonLegacy,
  sqlToNosql,
  sqlDialectConverter,
  sqlIndexAdvisor,
} from "../../../src/tools/sql";

describe("data imports", () => {
  it("keeps quoted separators, embedded newlines, apostrophes and leading zeros", async () => {
    const input = 'code,"given,name",note\r\n001,"O\'Neil, Sam","a""b\r\nc"';
    expect(await executeTool(csvToSqlInsert, { input })).toMatchObject({
      success: true,
      data: {
        output:
          "INSERT INTO my_table (code, \"given,name\", note)\nVALUES\n  ('001', 'O''Neil, Sam', 'a\"b\r\nc');",
      },
    });
  });
  it("can keep all fields textual, including blanks and NULL", async () => {
    expect(
      await executeTool(
        csvToSqlInsert,
        { input: "x\ty\tz\n2\t\tNULL" },
        { delimiter: "\\t", inferNumbers: false, nullValues: "none" }
      )
    ).toMatchObject({
      success: true,
      data: {
        output: "INSERT INTO my_table (x, y, z)\nVALUES\n  ('2', '', 'NULL');",
      },
    });
  });
  it.each(["a,a\n1,2", "a,b\n1", "a,b\n1,2,3", 'a,b\n"unclosed', "a,\n1,2"])(
    "catches unreliable CSV headers or values %#",
    async (input) => {
      expect(await executeTool(csvToSqlInsert, { input })).toMatchObject({
        success: false,
      });
    }
  );
  it("keeps nested and top-level digits, escapes identifiers and fills absent keys", async () => {
    const input =
      '[{"id":9223372036854775807,"a\\"b":{"n":1.00e-4}},{"constructor":"abc"}]';
    expect(
      await executeTool(
        jsonToSqlInsert,
        { input },
        { tableName: "app.logs", dialect: "postgresql" }
      )
    ).toMatchObject({
      success: true,
      data: {
        output:
          'INSERT INTO "app"."logs" ("id", "a""b", "constructor")\nVALUES\n  (9223372036854775807, \'{"n":1.00e-4}\', NULL),\n  (NULL, NULL, \'abc\');',
      },
    });
  });
  it.each(['[{"x":1},false]', '{"a":1,"a":2}', "[{}]", "[[]]"])(
    "rejects unsupported JSON rows %#",
    async (input) => {
      expect(await executeTool(jsonToSqlInsert, { input })).toMatchObject({
        success: false,
      });
    }
  );
  it("keeps every object from an INSERT builder array", async () => {
    expect(
      await executeTool(sqlQueryBuilder, {
        operation: "insert",
        table: "events",
        values: '[{"n":1},{"n":2} ]',
      })
    ).toMatchObject({
      success: true,
      data: { output: "INSERT INTO events (n)\nVALUES\n  (1),\n  (2);" },
    });
  });
  it("leaves commas inside SET string values unchanged", async () => {
    expect(
      await executeTool(sqlQueryBuilder, {
        operation: "update",
        table: "people",
        setValues: "name = 'Lee, Sam'",
        where: "id = 1",
      })
    ).toMatchObject({
      success: true,
      data: { output: "UPDATE people\nSET name = 'Lee, Sam'\nWHERE id = 1;" },
    });
  });
});

describe("SQL lexical boundaries", () => {
  it("keeps dots, calls and decimals intact and terminates line comments", async () => {
    const input =
      "select count(u.id),u.order, 3.70, 'a  -- (,)' from users u -- fine\nwhere u.id>=7;";
    expect(await executeTool(sqlFormatter, { input })).toMatchObject({
      success: true,
      data: {
        output:
          "SELECT\n  COUNT(u.id),\n  u.order,\n  3.70,\n  'a  -- (,)'\nFROM\n  users u -- fine\nWHERE\n  u.id >= 7;",
      },
    });
  });
  it("leaves dollar-quoted function bodies and optimizer hints intact", async () => {
    const input =
      "SELECT /*+ hint */  $fn$ a  --b\n\n\n ; (c) $fn$,   'x,y' /* ordinary */ FROM t";
    expect(await executeTool(sqlMinify, { input })).toMatchObject({
      success: true,
      data: {
        output: "SELECT /*+ hint */ $fn$ a  --b\n\n\n ; (c) $fn$, 'x,y' FROM t",
      },
    });
  });
  it("preserves the newline after retained comments", async () => {
    expect(
      await executeTool(
        sqlMinify,
        { input: "SELECT x  -- keep\n   FROM t" },
        { removeComments: false }
      )
    ).toMatchObject({
      success: true,
      data: { output: "SELECT x -- keep\nFROM t" },
    });
  });
  it("compares literals exactly when ignoring keyword case, whitespace and comments", async () => {
    for (const [input1, input2] of [
      ["select 'Test'", "select 'test'"],
      ["select 'a  b'", "select 'a b'"],
      ["select '-- x'", "select '-- y'"],
      ['select "Id"', 'select "id"'],
    ]) {
      expect(await executeTool(sqlDiff, { input1, input2 })).toMatchObject({
        success: true,
        data: { identical: false },
      });
    }
    expect(
      await executeTool(sqlDiff, {
        input1: "select 'a' /*note*/ from t",
        input2: "SELECT 'a' FROM t",
      })
    ).toMatchObject({ success: true, data: { identical: true } });
  });
  it("warns about unfiltered changes even with misleading comments, literals or subqueries", async () => {
    const input =
      "-- prefix ;\nUPDATE t SET note = 'WHERE' /* WHERE */; DELETE FROM t WHERE id=1; UPDATE t SET n=(SELECT v FROM s WHERE x=2);";
    const result = await executeTool<{ warnings: unknown[] }>(sqlValidator, {
      input,
    });
    expect(result).toMatchObject({
      success: true,
      data: {
        valid: true,
        statementCount: 3,
        statementTypes: ["UPDATE", "DELETE", "UPDATE"],
      },
    });
    if (result.success) expect(result.data.warnings).toHaveLength(2);
  });
  it("locates the real source position after comments and empty lines", async () => {
    expect(
      await executeTool(sqlValidator, { input: "\n-- comment\n SELECT 'open" })
    ).toMatchObject({
      success: true,
      data: { valid: false, errors: [{ line: 3, column: 9 }] },
    });
  });
  it("escapes just the selected delimiter", async () => {
    expect(await executeTool(sqlEscape, { input: "a\"b'c" })).toMatchObject({
      success: true,
      data: { output: "a\"b''c", escapedCharCount: 1 },
    });
  });
  it("keeps literal contents untouched during dialect conversion", async () => {
    const result = await executeTool<{ output: string }>(sqlDialectConverter, {
      input: "SELECT 'DATETIME', \x60user\x60 FROM t WHERE v='a--b' LIMIT 1,5;",
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data.output).toContain(
        "SELECT 'DATETIME', \"user\" FROM t WHERE v='a--b' LIMIT 5 OFFSET 1;"
      );
  });
  it("recognizes top-level expressions and preserves whole JOIN conditions", async () => {
    const input =
      "SELECT COALESCE(a,b), 'WHERE x,y' FROM users u LEFT JOIN orders o ON o.user_id=u.id AND o.x=1 ORDER BY o.id LIMIT 2 OFFSET 1";
    const parsed = await executeTool<{ output: string }>(sqlParser, { input });
    expect(parsed.success).toBe(true);
    if (parsed.success)
      expect(JSON.parse(parsed.data.output)).toMatchObject({
        columns: ["COALESCE(a,b)", "'WHERE x,y'"],
        joins: [{ table: "orders", condition: "o.user_id=u.id AND o.x=1" }],
        orderBy: ["o.id"],
        limit: 2,
        offset: 1,
      });
    const explanation = await executeTool<{ output: string }>(sqlExplainer, {
      input,
    });
    expect(explanation.success).toBe(true);
    if (explanation.success) {
      expect(explanation.data.output).toContain("Selects 2 column(s)");
      expect(explanation.data.output).not.toContain("Filters rows");
    }
  });
  it("keeps SQL AST numbers and escaped apostrophes", async () => {
    const result = await executeTool<{ output: string }>(sqlToJsonLegacy, {
      input: "SELECT -0.5, 1e4, 9223372036854775807, 'O''Reilly' FROM t",
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(JSON.parse(result.data.output)).toMatchObject({
        columns: [
          { value: -0.5 },
          { value: 10000 },
          { value: "9223372036854775807", numeric: true },
          { value: "O'Reilly" },
        ],
      });
  });
  it("keeps a semicolon in a literal out of query counts and resolves UPDATE columns", async () => {
    expect(
      await executeTool(sqlIndexAdvisor, {
        input: "UPDATE items SET note=';WHERE x=1' WHERE id >= 8",
      })
    ).toMatchObject({
      success: true,
      data: {
        analyzedQueries: 1,
        suggestions: [
          {
            table: "items",
            columns: ["id"],
            reason: "Column used in WHERE clause with >= operator",
          },
        ],
      },
    });
  });
});

describe("MongoDB translation", () => {
  it("retains boolean filters and escaped string values", async () => {
    expect(
      await executeTool(sqlToNosql, {
        input:
          "SELECT * FROM items WHERE active=true AND name='O''Neil AND Son' ORDER BY qty DESC, id LIMIT 5 OFFSET 3;",
      })
    ).toMatchObject({
      success: true,
      data: {
        output:
          'db.items.find({ "active": true, "name": "O\'Neil AND Son" }).sort({ "qty": -1, "id": 1 }).skip(3).limit(5)',
      },
    });
  });
  it("avoids duplicate object keys for repeated conditions", async () => {
    expect(
      await executeTool(sqlToNosql, {
        input: "SELECT * FROM items WHERE qty>=2 AND qty<8",
      })
    ).toMatchObject({
      success: true,
      data: {
        output:
          'db.items.find({ "$and": [{ "qty": { "$gte": 2 } }, { "qty": { "$lt": 8 } }] })',
      },
    });
  });
  it.each([
    "SELECT * FROM users LIMIT 0",
    "SELECT * FROM x JOIN y ON x.id=y.id",
    "DELETE FROM t WHERE name=",
    "SELECT * FROM t; DELETE FROM t;",
  ])("fails closed on unsupported clauses %#", async (input) => {
    expect(await executeTool(sqlToNosql, { input })).toMatchObject({
      success: false,
    });
  });
});
