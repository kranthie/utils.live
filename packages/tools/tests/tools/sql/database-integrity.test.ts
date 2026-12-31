import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  connectionStringBuilder,
  databaseUrlConverter,
  dsnParser,
  redisCommandBuilder,
  mongodbQueryBuilder,
  elasticsearchQueryBuilder,
  sqlCreateTableGenerator,
  sqlInsertGenerator,
  sqlSelectBuilder,
  sqlMigrationGenerator,
  sqlSchemaDiff,
  erDiagramGenerator,
} from "../../../src/tools/sql";

describe("connection settings", () => {
  it("recognizes a JDBC URL before trying PDO and decodes its components", async () => {
    const result = await executeTool<{ output: string }>(dsnParser, {
      input: "jdbc:postgresql://[::1]:5432/a%20b?k=x%3Dy",
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(JSON.parse(result.data.output)).toMatchObject({
        format: "jdbc",
        driver: "postgresql",
        host: "::1",
        port: 5432,
        database: "a b",
        parameters: { k: "x=y" },
      });
  });
  it.each(["db.test:6543", "[::1]:6543", "db.test\\path", "[::g]"])(
    "rejects malformed or combined hosts %s",
    async (host) => {
      expect(
        await executeTool(connectionStringBuilder, { host, port: 3000 })
      ).toMatchObject({ success: false });
    }
  );

  it.each([
    ["Driver={Test};Server=local;Pwd={a;b}}c};Port=5432", "odbc", "a;b}c"],
    ['Host=local;Port=5432;Database=db;Password="a;b""c"', "ado.net", 'a;b"c'],
  ])(
    "retains semicolons and escaped delimiters in %s",
    async (input, format, password) => {
      const result = await executeTool<{ output: string }>(dsnParser, {
        input,
      });
      expect(result.success).toBe(true);
      if (result.success)
        expect(JSON.parse(result.data.output)).toMatchObject({
          format,
          password,
          host: "local",
          port: 5432,
        });
    }
  );

  it("retains every repeated JDBC option in source order", async () => {
    const result = await executeTool<{ output: string }>(dsnParser, {
      input: "jdbc:postgresql://example.test/app?k=one&k=two&k=three&v=single",
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(JSON.parse(result.data.output)).toMatchObject({
        parameters: { k: ["one", "two", "three"], v: "single" },
      });
  });

  it.each([
    "mysql:host=test;port=33x",
    "Driver={Test};Server=local;Pwd={one;two",
    "Driver=test;Port=65536",
    "Host=a;host=b",
  ])("rejects a partial connection string %s", async (input) => {
    expect(await executeTool(dsnParser, { input })).toMatchObject({
      success: false,
    });
  });

  it("carries encoded fields and SSL parameters into an environment URL", async () => {
    const result = await executeTool<{ output: string }>(
      connectionStringBuilder,
      {
        host: "::1",
        username: "demo",
        password: "test #1",
        database: "sample/data",
        ssl: true,
        options: "sslmode=verify-full",
        format: "env",
      }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.output).toContain('DB_PASSWORD="test #1"');
      expect(result.data.output).toContain(
        "DATABASE_URL=postgresql://demo:test%20%231@[::1]:5432/sample%2Fdata?sslmode=verify-full"
      );
    }
  });
  it("preserves a password-only secure Redis URL including IPv6", async () => {
    const built = await executeTool<{ output: string }>(
      connectionStringBuilder,
      {
        driver: "redis",
        host: "::1",
        database: "4",
        password: "sample#1",
        ssl: true,
      }
    );
    expect(built).toMatchObject({
      success: true,
      data: { output: "rediss://:sample%231@[::1]/4" },
    });
    if (!built.success) return;
    const result = await executeTool<{ output: string }>(
      databaseUrlConverter,
      { input: built.data.output },
      { targetFormat: "json" }
    );
    expect(result.success).toBe(true);
    if (result.success)
      expect(JSON.parse(result.data.output)).toMatchObject({
        host: "::1",
        port: 6379,
        username: "",
        password: "sample#1",
        database: "4",
        ssl: true,
      });
  });
});

describe("command text only", () => {
  it("quotes JSON payloads and keys for the Redis prompt", async () => {
    expect(
      await executeTool(redisCommandBuilder, {
        operation: "set",
        key: "a key",
        value: '{"word":"a"}',
      })
    ).toMatchObject({
      success: true,
      data: { output: 'SET "a key" "{\\"word\\":\\"a\\"}"' },
    });
  });
  it.each([
    ["node-redis", "expire", 'await client.expire("queue", 120);'],
    ["python", "rpush", 'r.rpush("queue", "task")'],
    ["ioredis", "hdel", 'await redis.hdel("queue", "old");'],
    ["python", "keys", 'r.keys("jobs:*")'],
  ])("keeps arguments for %s %s", async (format, operation, output) => {
    expect(
      await executeTool(redisCommandBuilder, {
        format,
        operation,
        key: "queue",
        value: "task",
        ttl: 120,
        field: "old",
        pattern: "jobs:*",
      })
    ).toMatchObject({ success: true, data: { output } });
  });
  it("translates Python data literals without changing quoted text", async () => {
    const result = await executeTool<{ output: string }>(mongodbQueryBuilder, {
      format: "python",
      filter: '{"active":true,"text":"false","missing":null}',
      sort: '{"n":-1}',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.output).toContain(
        '{"active":True,"text":"false","missing":None}'
      );
      expect(result.data.output).toContain(
        'cursor.sort(list({"n":-1}.items()))'
      );
    }
  });
  it("reports bad search clauses instead of removing the filter", async () => {
    expect(
      await executeTool(elasticsearchQueryBuilder, {
        queryType: "bool",
        must: "[invalid",
      })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(mongodbQueryBuilder, { operation: "find", filter: "{" })
    ).toMatchObject({ success: false });
  });
  it.each(["json", "curl", "python"])(
    "keeps large integer filters exact in %s search snippets",
    async (format) => {
      const result = await executeTool<{ output: string }>(
        elasticsearchQueryBuilder,
        {
          queryType: "bool",
          must: '[{"term":{"id":9007199254740993}}]',
          format,
        }
      );
      expect(result.success).toBe(true);
      if (result.success)
        expect(result.data.output).toContain("9007199254740993");
    }
  );
  it("does not silently replace duplicate filter fields", async () => {
    const filter = '{"term":{"id":1,"\\u0069d":2}}';
    expect(
      await executeTool(elasticsearchQueryBuilder, {
        queryType: "bool",
        must: "[" + filter + "]",
      })
    ).toMatchObject({ success: false });
    expect(await executeTool(mongodbQueryBuilder, { filter })).toMatchObject({
      success: false,
    });
  });
  it.each(["node", "shell"])(
    "declines numbers that a %s MongoDB snippet would round",
    async (format) => {
      expect(
        await executeTool(mongodbQueryBuilder, {
          format,
          filter: '{"id":9007199254740993}',
        })
      ).toMatchObject({ success: false });
    }
  );
  it("uses Python lookup syntax for reserved collections and preserves JSON strings and integer IDs", async () => {
    const result = await executeTool<{ output: string }>(mongodbQueryBuilder, {
      format: "python",
      collection: "class",
      filter: '{"id":9007199254740993,"smile":"\\uD83D\\uDE00","path":"a\\/b"}',
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data.output).toContain(
        'db["class"].find({"id":9007199254740993,"smile":"😀","path":"a/b"})'
      );
  });
  it("retains special property names in JavaScript MongoDB documents", async () => {
    const filter = '{"nested":{"__proto__":"literal"}}';
    const result = await executeTool<{ output: string }>(mongodbQueryBuilder, {
      filter,
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data.output).toContain(
        "find(JSON.parse(" + JSON.stringify(filter) + "))"
      );
  });

  it("requires documents for a MongoDB pipeline and bulk insert", async () => {
    expect(
      await executeTool(mongodbQueryBuilder, {
        operation: "aggregate",
        pipeline: '[{"$match":{}}, null]',
      })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(mongodbQueryBuilder, {
        operation: "insertMany",
        document: "[{},[]]",
      })
    ).toMatchObject({ success: false });
  });

  it("translates a Python bool filter to True", async () => {
    const result = await executeTool<{ output: string }>(
      elasticsearchQueryBuilder,
      {
        queryType: "bool",
        must: '[{"term":{"active":true}}]',
        format: "python",
      }
    );
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.output).toContain('"active": True');
  });
});

describe("schema review", () => {
  const schema =
    "CREATE TABLE notes(id INT, note TEXT DEFAULT 'needs, review')";
  it("compares quoted ENUM labels exactly while ignoring keyword case and spacing", async () => {
    const input1 = "CREATE TABLE events (state ENUM('On', 'Off'));";
    for (const [label, identical] of [
      ["On", true],
      ["on", false],
    ] as const) {
      const input2 = "CREATE TABLE events (state enum('" + label + "','Off'));";
      const result = await executeTool(
        sqlSchemaDiff,
        { input1, input2 },
        { dialect: "mysql" }
      );
      expect(result).toMatchObject({ success: true, data: { identical } });
      if (!identical)
        expect(result).toMatchObject({
          data: {
            migrationSql:
              "ALTER TABLE events MODIFY COLUMN state enum('on','Off');",
          },
        });
    }
  });

  it.each([
    "id TEXT",
    "id INT DEFAULT 2",
    "id INT NOT NULL",
    "id INT, owner TEXT UNIQUE",
    "id INT, date TEXT DEFAULT CURRENT_DATE",
    "id INT, score INTEGER NOT NULL",
  ])(
    "withholds partial SQLite drafts when a change needs review for %s",
    async (columns) => {
      const result = await executeTool(
        sqlSchemaDiff,
        {
          input1: "CREATE TABLE backup(id INT); CREATE TABLE events(id INT);",
          input2: "CREATE TABLE events(" + columns + ");",
        },
        { dialect: "sqlite" }
      );
      expect(result).toMatchObject({
        success: true,
        data: {
          identical: false,
          migrationSql:
            "-- SQLite changes need manual review for events.\n-- Check the differences and plan a table rebuild where needed. No statements generated.",
        },
      });
    }
  );

  it("retains a supported SQLite add with a constant default", async () => {
    const result = await executeTool(
      sqlSchemaDiff,
      {
        input1: "CREATE TABLE events(id INT);",
        input2: "CREATE TABLE events(id INT, records INT DEFAULT 1);",
      },
      { dialect: "sqlite" }
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        migrationSql: "ALTER TABLE events ADD COLUMN records INT DEFAULT 1;",
      },
    });
  });

  it("keeps exact added column definitions in a migration, even during case-insensitive comparison", async () => {
    const declarations = [
      "\"displayName\" TEXT NOT NULL UNIQUE DEFAULT 'New user'",
      "score DOUBLE PRECISION DEFAULT (1 + 2) CHECK (score > 0)",
      "tags TEXT[]",
      "checked_at TIMESTAMP WITH TIME ZONE",
      "owner_id INTEGER REFERENCES owners(id)",
    ];
    expect(
      await executeTool(
        sqlSchemaDiff,
        {
          input1: 'CREATE TABLE "People" (id INT);',
          input2:
            'CREATE TABLE "People" (id INT, ' + declarations.join(", ") + ");",
        },
        { dialect: "postgresql" }
      )
    ).toMatchObject({
      success: true,
      data: {
        migrationSql: declarations
          .map((col) => 'ALTER TABLE "People" ADD COLUMN ' + col + ";")
          .join("\n\n"),
      },
    });
  });

  it("uses the existing SQL identifiers for modified and removed fields", async () => {
    const input1 =
      'CREATE TABLE "People" ("Score" INT DEFAULT (1 + 2), "Old" TEXT); CREATE TABLE "Archive" (id INT);';
    const input2 =
      'CREATE TABLE "People" ("Score" DOUBLE PRECISION DEFAULT (1 + (2 * 3)));';
    expect(
      await executeTool(
        sqlSchemaDiff,
        { input1, input2 },
        { dialect: "postgresql" }
      )
    ).toMatchObject({
      success: true,
      data: {
        migrationSql: [
          'DROP TABLE IF EXISTS "Archive";',
          'ALTER TABLE "People" DROP COLUMN "Old";',
          'ALTER TABLE "People" ALTER COLUMN "Score" TYPE DOUBLE PRECISION;',
          'ALTER TABLE "People" ALTER COLUMN "Score" SET DEFAULT (1 + (2 * 3));',
        ].join("\n\n"),
      },
    });
  });

  it("uses one complete MySQL definition for type, nullability and default changes", async () => {
    const definition = "`itemCount` BIGINT UNSIGNED NOT NULL DEFAULT 0";
    expect(
      await executeTool(
        sqlSchemaDiff,
        {
          input1: "CREATE TABLE `Orders` (`itemCount` INTEGER DEFAULT NULL);",
          input2: "CREATE TABLE `Orders` (" + definition + ");",
        },
        { dialect: "mysql" }
      )
    ).toMatchObject({
      success: true,
      data: {
        migrationSql: "ALTER TABLE `Orders` MODIFY COLUMN " + definition + ";",
      },
    });
  });

  it("distinguishes an array type change from words inside a check or default", async () => {
    const input1 =
      "CREATE TABLE tags (name TEXT DEFAULT 'NOT NULL' CHECK (name IS NOT NULL), words TEXT);";
    const input2 =
      "CREATE TABLE tags (name TEXT DEFAULT 'NOT NULL', words TEXT[]);";
    expect(await executeTool(sqlSchemaDiff, { input1, input2 })).toMatchObject({
      success: true,
      data: {
        migrationSql: "ALTER TABLE tags ALTER COLUMN words TYPE TEXT[];",
      },
    });
  });

  it("accepts a final statement without a terminator and recognizes full quoted defaults", async () => {
    const input1 = schema + ";";
    expect(
      await executeTool(sqlSchemaDiff, { input1, input2: schema })
    ).toMatchObject({ success: true, data: { identical: true } });
    expect(
      await executeTool(sqlSchemaDiff, {
        input1,
        input2: schema.replace("review", "work"),
      })
    ).toMatchObject({
      success: true,
      data: {
        migrationSql:
          "ALTER TABLE notes ALTER COLUMN note SET DEFAULT 'needs, work';",
      },
    });
    expect(
      await executeTool(erDiagramGenerator, { input: schema })
    ).toMatchObject({ success: true });
  });
  it.each([
    "CREATE TABLE notes(id INT",
    "CREAT TABLE notes(id INT)",
    "/* empty */",
    "CREATE TABLE notes(id INT);CREATE TABLE notes(id INT)",
  ])("does not infer table removals from unparsed DDL %#", async (input2) => {
    expect(
      await executeTool(sqlSchemaDiff, { input1: schema, input2 })
    ).toMatchObject({ success: false });
  });
  it("keeps the rollback separate and comments it for review", async () => {
    const input = {
      name: "revision",
      actions: [
        {
          action: "add_column",
          table: "notes",
          column: "revision",
          type: "INT",
        },
      ],
    };
    for (const direction of [undefined, "up", "down", "review"]) {
      const result = await executeTool<{
        output: string;
        upSql: string;
        downSql: string;
      }>(sqlMigrationGenerator, input, {
        direction,
        includeTimestamp: false,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        const { output, upSql, downSql } = result.data;
        if (direction === "review")
          expect(output).toContain(
            "\n-- ALTER TABLE notes DROP COLUMN revision;"
          );
        else expect(output).toBe(direction === "down" ? downSql : upSql);
        expect(upSql).not.toContain("DROP COLUMN");
        expect(downSql).not.toContain("ADD COLUMN");
      }
    }
  });
  it("places AUTOINCREMENT after an SQLite integer primary key", async () => {
    expect(
      await executeTool(
        sqlCreateTableGenerator,
        {
          tableName: "queue",
          columns: [
            {
              name: "id",
              type: "INTEGER",
              primaryKey: true,
              autoIncrement: true,
            },
          ],
        },
        { dialect: "sqlite" }
      )
    ).toMatchObject({
      success: true,
      data: {
        output:
          "CREATE TABLE queue (\n  id INTEGER PRIMARY KEY AUTOINCREMENT\n);",
      },
    });
    expect(
      await executeTool(
        sqlCreateTableGenerator,
        {
          tableName: "queue",
          columns: [
            { name: "id", type: "TEXT", primaryKey: true, autoIncrement: true },
          ],
        },
        { dialect: "sqlite" }
      )
    ).toMatchObject({ success: false });
  });
  it("handles an upsert with no mutable columns", async () => {
    expect(
      await executeTool(
        sqlInsertGenerator,
        { tableName: "t", columns: ["n"], rows: [[3]] },
        { dialect: "sqlite", onConflict: "update" }
      )
    ).toMatchObject({
      success: true,
      data: {
        output: "INSERT INTO t (n)\nVALUES\n  (3)\nON CONFLICT (n) DO NOTHING;",
      },
    });
  });
  it("uses IS NULL and checks BETWEEN and IN arity", async () => {
    const query = { table: "items", columns: ["id"] };
    const result = await executeTool<{ output: string }>(sqlSelectBuilder, {
      ...query,
      where: [{ column: "deleted", value: null }],
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.output).toContain("deleted IS NULL");
    for (const where of [
      [{ column: "qty", operator: "BETWEEN", value: [1] }],
      [{ column: "qty", operator: "IN", value: [] }],
    ]) {
      expect(
        await executeTool(sqlSelectBuilder, { ...query, where })
      ).toMatchObject({ success: false });
    }
  });
});
