import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  sqlCreateTableGenerator,
  sqlMigrationGenerator,
} from "../../../src/tools/sql";

type Action = Record<string, unknown>;

async function plan(
  actions: Action[],
  dialect = "sqlite",
  direction = "up"
): Promise<string> {
  const result = await executeTool<{ output: string }>(
    sqlMigrationGenerator,
    { name: "Queue update", actions },
    { dialect, direction, includeTimestamp: false }
  );
  if (!result.success) throw new Error(result.error.message);
  return result.data.output;
}

const add = {
  action: "add_column",
  table: "notes",
  column: "revision",
  type: "INTEGER",
  nullable: false,
  defaultValue: "0",
};
const modify = {
  action: "modify_column",
  table: "notes",
  column: "revision",
  newType: "BIGINT",
};
const fk = {
  action: "add_foreign_key",
  table: "orders",
  column: "owner",
  referencesTable: "user",
  referencesColumn: "id",
};

describe("migration drafts", () => {
  it("preserves raw SQL identifiers, quoted defaults and rollback order for SQLite", async () => {
    const batch = [
      {
        action: "create_table",
        table: "order",
        columns: [
          { name: "select", type: "INTEGER", primaryKey: true },
          {
            name: 'item "label"',
            type: "TEXT",
            defaultValue: "'first; then second'",
          },
        ],
      },
      {
        action: "add_index",
        name: "group",
        table: "order",
        columns: ['item "label"'],
      },
      add,
    ];
    const up = await plan(batch);
    expect(up).toContain(
      'CREATE TABLE "order" (\n  "select" INTEGER PRIMARY KEY,'
    );
    expect(up).toContain(
      '"item ""label""" TEXT DEFAULT \'first; then second\''
    );
    expect(up).toContain('CREATE INDEX "group" ON "order" ("item ""label""");');
    expect(up).toContain(
      'ALTER TABLE "notes" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;'
    );
    const down = await plan(batch, "sqlite", "down");
    expect(down).toContain(
      'ALTER TABLE "notes" DROP COLUMN "revision";\n\nDROP INDEX "group";\n\nDROP TABLE IF EXISTS "order";'
    );
  });
  it.each([
    { ...add, defaultValue: undefined },
    { ...add, defaultValue: " null " },
    { ...add, defaultValue: "CURRENT_DATE", nullable: true },
    { ...add, defaultValue: "(1+2)", nullable: true },
    { ...add, type: "INT UNIQUE" },
    { ...add, type: "TEXT NOT NULL", nullable: true, defaultValue: undefined },
    fk,
    modify,
  ])(
    "withholds a SQLite batch when a step needs manual work ($action)",
    async (invalid) => {
      await expect(plan([add, invalid])).rejects.toThrow(/SQLite/);
    }
  );
  it.each([
    { action: "drop_table", table: "drafts" },
    { action: "drop_column", column: "note", table: "items" },
    { action: "drop_index", name: "draft_index" },
    modify,
  ])(
    "leaves no partial rollback when the original definition for $action is missing",
    async (action) => {
      const down = await plan([add, action], "postgresql", "down");
      expect(down).toContain("Manual rollback required");
      expect(down).toContain('DROP COLUMN "revision"');
      expect(down.split("\n").every((line) => line.startsWith("-- "))).toBe(
        true
      );
    }
  );
  it("requires the table for MySQL DROP INDEX, with the same name as an index rollback", async () => {
    const drop = { action: "drop_index", name: "sort_key" };
    await expect(plan([drop], "mysql")).rejects.toThrow(/table/);
    const up = await plan([{ ...drop, table: "records" }], "mysql");
    const down = await plan(
      [
        {
          action: "add_index",
          table: "records",
          name: "sort_key",
          columns: ["order"],
        },
      ],
      "mysql",
      "down"
    );
    expect(up).toContain("DROP INDEX \x60sort_key\x60 ON \x60records\x60;");
    expect(down).toContain("DROP INDEX \x60sort_key\x60 ON \x60records\x60;");
    expect(up).toContain("commits implicitly");
    expect(up).not.toMatch(/BEGIN;|COMMIT;/);
  });
  it("avoids empty or incomplete column definitions", async () => {
    await expect(
      plan([{ ...modify, newType: undefined }], "mysql")
    ).rejects.toThrow("newType");
    await expect(
      plan([{ ...modify, newType: undefined }], "postgresql")
    ).rejects.toThrow("Specify");
    await expect(plan([{ ...add, type: " " }], "postgresql")).rejects.toThrow(
      "SQL type"
    );
    await expect(
      plan([{ action: "create_table", table: "archive", columns: [] }])
    ).rejects.toThrow("one column");
    await expect(
      plan([
        { action: "add_index", table: "archive", name: "empty", columns: [] },
      ])
    ).rejects.toThrow("one column");
  });
  it("keeps mixed-case PostgreSQL names aligned between table and migration generators", async () => {
    const table = await executeTool<{ output: string }>(
      sqlCreateTableGenerator,
      { tableName: "AuditLog", columns: [{ name: "eventId", type: "BIGINT" }] },
      { dialect: "postgresql", schema: "app" }
    );
    if (!table.success) throw new Error(table.error.message);
    expect(table.data.output).toContain(
      'CREATE TABLE "app"."AuditLog" (\n  "eventId" BIGINT'
    );
    expect(
      await plan(
        [
          {
            ...modify,
            table: "app.AuditLog",
            column: "eventId",
            newType: "TEXT",
          },
        ],
        "postgresql"
      )
    ).toContain(
      'ALTER TABLE "app"."AuditLog" ALTER COLUMN "eventId" TYPE TEXT;'
    );
  });
});
