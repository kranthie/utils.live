import { insertName } from "./insert-values";
import { maskSql, scanSql } from "./sql-tokens";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { EXEC_FAILED } from "../../core/error-codes";

const addColumnSchema = z.object({
  action: z.literal("add_column"),
  table: z.string(),
  column: z.string(),
  type: z.string(),
  nullable: z.boolean().default(true),
  defaultValue: z.string().optional(),
});

const dropColumnSchema = z.object({
  action: z.literal("drop_column"),
  table: z.string(),
  column: z.string(),
});

const renameColumnSchema = z.object({
  action: z.literal("rename_column"),
  table: z.string(),
  oldName: z.string(),
  newName: z.string(),
});

const modifyColumnSchema = z.object({
  action: z.literal("modify_column"),
  table: z.string(),
  column: z.string(),
  newType: z.string().optional(),
  nullable: z.boolean().optional(),
  defaultValue: z.string().optional(),
});

const createTableSchema = z.object({
  action: z.literal("create_table"),
  table: z.string(),
  columns: z.array(
    z.object({
      name: z.string(),
      type: z.string(),
      nullable: z.boolean().default(true),
      primaryKey: z.boolean().default(false),
      defaultValue: z.string().optional(),
    })
  ),
});

const dropTableSchema = z.object({
  action: z.literal("drop_table"),
  table: z.string(),
});

const renameTableSchema = z.object({
  action: z.literal("rename_table"),
  oldName: z.string(),
  newName: z.string(),
});

const addIndexSchema = z.object({
  action: z.literal("add_index"),
  table: z.string(),
  name: z.string(),
  columns: z.array(z.string()),
  unique: z.boolean().default(false),
});

const dropIndexSchema = z.object({
  action: z.literal("drop_index"),
  table: z.string().optional().describe("Required for a MySQL index"),
  name: z.string(),
});

const addForeignKeySchema = z.object({
  action: z.literal("add_foreign_key"),
  table: z.string(),
  column: z.string(),
  referencesTable: z.string(),
  referencesColumn: z.string(),
  onDelete: z
    .enum(["CASCADE", "SET NULL", "RESTRICT", "NO ACTION"])
    .default("NO ACTION"),
  constraintName: z.string().optional(),
});

const migrationActionSchema = z.discriminatedUnion("action", [
  addColumnSchema,
  dropColumnSchema,
  renameColumnSchema,
  modifyColumnSchema,
  createTableSchema,
  dropTableSchema,
  renameTableSchema,
  addIndexSchema,
  dropIndexSchema,
  addForeignKeySchema,
]);

const inputSchema = z.object({
  name: z.string().describe("Migration name/description"),
  actions: z
    .array(migrationActionSchema)
    .min(1)
    .describe(
      "Use raw names for tables and columns. Enter types and default expressions as SQL."
    ),
});

const outputSchema = z.object({
  output: z.string().describe("Generated migration SQL"),
  upSql: z.string().describe("Forward migration SQL"),
  downSql: z.string().describe("Rollback migration SQL"),
  actionCount: z.number().describe("Number of migration actions"),
});

const optionsSchema = z.object({
  dialect: z
    .enum(["standard", "mysql", "postgresql", "sqlite"])
    .default("standard")
    .describe("SQL dialect"),
  direction: z
    .enum(["up", "down", "review"])
    .default("up")
    .describe(
      "Choose forward SQL, rollback SQL, or both with the rollback commented out"
    ),
  includeTransaction: z
    .boolean()
    .default(true)
    .describe(
      "Wrap in a transaction where supported. MySQL schema changes commit implicitly."
    ),
  includeTimestamp: z
    .boolean()
    .default(true)
    .describe("Include timestamp comment"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;
type MigrationAction = z.infer<typeof migrationActionSchema>;

type Dialect = Options["dialect"];

function prepare(action: MigrationAction, dialect: Dialect): MigrationAction {
  // Actions describe raw identifiers. SQL type expressions and defaults
  // remain SQL, so preserve literal quotes and commas inside them.
  const name = (value: string): string => {
    if (/[\r\n]/.test(value))
      throw new Error("Use a single line for each identifier.");
    return insertName(value, dialect, dialect === "sqlite");
  };
  const table = (value: string): string =>
    value
      .split(".")
      .map((part) => name(part.trim()))
      .join(".");
  const checkDefinition = (value: string): void => {
    const tokens = scanSql(value);
    if (
      !value.trim() ||
      tokens.some(
        (t) =>
          t.unclosed ||
          t.kind === "block" ||
          t.kind === "line" ||
          t.text === ";"
      )
    )
      throw new Error(
        "Enter a SQL type or default expression without comments or statement terminators."
      );
  };
  if ("defaultValue" in action && action.defaultValue !== undefined)
    checkDefinition(action.defaultValue);
  switch (action.action) {
    case "add_column": {
      checkDefinition(action.type);
      if (dialect === "sqlite") {
        const fallback = action.defaultValue?.trim();
        if (!action.nullable && (!fallback || /^null$/i.test(fallback)))
          throw new Error(
            "For an existing SQLite table, supply a non-null constant default or add a nullable column and populate it first."
          );
        if (
          (fallback &&
            /^(?:\(|CURRENT_(?:DATE|TIME|TIMESTAMP)\b)/i.test(fallback)) ||
          /\b(?:PRIMARY|UNIQUE|REFERENCES|GENERATED|DEFAULT|NOT\s+NULL)\b/i.test(
            maskSql(scanSql(action.type))
          )
        )
          throw new Error(
            "For SQLite ADD COLUMN, use a simple type and a constant default. Plan a table rebuild for this definition."
          );
      }
      return {
        ...action,
        table: table(action.table),
        column: name(action.column),
      };
    }
    case "modify_column":
      if (dialect === "sqlite")
        throw new Error(
          "Plan a table rebuild for SQLite column changes. This generator cannot reconstruct the existing definition."
        );
      if (dialect === "mysql" && !action.newType?.trim())
        throw new Error(
          "MySQL MODIFY COLUMN requires newType. Include all attributes you want to retain."
        );
      if (
        action.newType === undefined &&
        action.nullable === undefined &&
        action.defaultValue === undefined
      )
        throw new Error("Specify a type, nullability or default to modify.");
      if (action.newType !== undefined) checkDefinition(action.newType);
      return {
        ...action,
        table: table(action.table),
        column: name(action.column),
      };
    case "drop_column":
      return {
        ...action,
        table: table(action.table),
        column: name(action.column),
      };
    case "rename_column":
      return {
        ...action,
        table: table(action.table),
        oldName: name(action.oldName),
        newName: name(action.newName),
      };
    case "create_table": {
      if (!action.columns.length)
        throw new Error("Supply at least one column for CREATE TABLE.");
      if (action.columns.filter((col) => col.primaryKey).length > 1)
        throw new Error(
          "Use a single primary key or define a composite key with the Create Table Generator."
        );
      return {
        ...action,
        table: table(action.table),
        columns: action.columns.map((column) => {
          checkDefinition(column.type);
          if (column.defaultValue !== undefined)
            checkDefinition(column.defaultValue);
          return { ...column, name: name(column.name) };
        }),
      };
    }
    case "drop_table":
      return { ...action, table: table(action.table) };
    case "rename_table":
      if (
        dialect !== "mysql" &&
        (action.newName.includes(".") || action.oldName.includes("."))
      )
        throw new Error(
          "Use unqualified names for both sides of this table rename."
        );
      return {
        ...action,
        oldName: table(action.oldName),
        newName: table(action.newName),
      };
    case "add_index": {
      if (!action.columns.length)
        throw new Error("Supply at least one column for the index.");
      if (dialect === "sqlite" && action.table.includes("."))
        throw new Error("SQLite index actions need an unqualified table name.");
      return {
        ...action,
        table: table(action.table),
        name: name(action.name),
        columns: action.columns.map(name),
      };
    }
    case "drop_index":
      if (dialect === "mysql" && !action.table?.trim())
        throw new Error("Include table when dropping a MySQL index.");
      return {
        ...action,
        name: dialect === "mysql" ? name(action.name) : table(action.name),
        table: action.table ? table(action.table) : undefined,
      };
    case "add_foreign_key":
      if (dialect === "sqlite")
        throw new Error(
          "To add a foreign key to an existing SQLite table, plan a table rebuild with the complete definition."
        );
      return {
        ...action,
        table: table(action.table),
        column: name(action.column),
        referencesTable: table(action.referencesTable),
        referencesColumn: name(action.referencesColumn),
        constraintName: name(
          action.constraintName ?? "fk_" + action.table + "_" + action.column
        ),
      };
  }
}

function asComments(text: string): string {
  return text
    .split(/\r\n?|\n/)
    .map((line) => "-- " + line)
    .join("\n");
}

/**
 * Generates the UP (forward) SQL for a migration action.
 */
function generateUpSql(action: MigrationAction, dialect: string): string {
  switch (action.action) {
    case "add_column": {
      let sql = `ALTER TABLE ${action.table} ADD COLUMN ${action.column} ${action.type}`;
      if (!action.nullable) sql += " NOT NULL";
      if (action.defaultValue !== undefined)
        sql += ` DEFAULT ${action.defaultValue}`;
      return sql + ";";
    }
    case "drop_column":
      return `ALTER TABLE ${action.table} DROP COLUMN ${action.column};`;
    case "rename_column":
      return `ALTER TABLE ${action.table} RENAME COLUMN ${action.oldName} TO ${action.newName};`;
    case "modify_column": {
      if (dialect === "mysql") {
        const parts = [
          `ALTER TABLE ${action.table} MODIFY COLUMN ${action.column}`,
        ];
        if (action.newType) parts.push(action.newType);
        if (action.nullable !== undefined)
          parts.push(action.nullable ? "NULL" : "NOT NULL");
        if (action.defaultValue !== undefined)
          parts.push(`DEFAULT ${action.defaultValue}`);
        return parts.join(" ") + ";";
      }
      // PostgreSQL uses ALTER COLUMN
      const stmts: string[] = [];
      if (action.newType) {
        stmts.push(
          `ALTER TABLE ${action.table} ALTER COLUMN ${action.column} TYPE ${action.newType};`
        );
      }
      if (action.nullable !== undefined) {
        if (action.nullable) {
          stmts.push(
            `ALTER TABLE ${action.table} ALTER COLUMN ${action.column} DROP NOT NULL;`
          );
        } else {
          stmts.push(
            `ALTER TABLE ${action.table} ALTER COLUMN ${action.column} SET NOT NULL;`
          );
        }
      }
      if (action.defaultValue !== undefined) {
        stmts.push(
          `ALTER TABLE ${action.table} ALTER COLUMN ${action.column} SET DEFAULT ${action.defaultValue};`
        );
      }
      return stmts.join("\n");
    }
    case "create_table": {
      const colDefs = action.columns.map((col) => {
        let def = `  ${col.name} ${col.type}`;
        if (col.primaryKey) def += " PRIMARY KEY";
        if (!col.nullable && !col.primaryKey) def += " NOT NULL";
        if (col.defaultValue !== undefined)
          def += ` DEFAULT ${col.defaultValue}`;
        return def;
      });
      return `CREATE TABLE ${action.table} (\n${colDefs.join(",\n")}\n);`;
    }
    case "drop_table":
      return `DROP TABLE ${action.table};`;
    case "rename_table":
      if (dialect === "mysql") {
        return `RENAME TABLE ${action.oldName} TO ${action.newName};`;
      }
      return `ALTER TABLE ${action.oldName} RENAME TO ${action.newName};`;
    case "add_index": {
      const uniqueStr = action.unique ? "UNIQUE " : "";
      return `CREATE ${uniqueStr}INDEX ${action.name} ON ${action.table} (${action.columns.join(", ")});`;
    }
    case "drop_index":
      if (dialect === "mysql")
        return "DROP INDEX " + action.name + " ON " + action.table + ";";
      return `DROP INDEX ${action.name};`;
    case "add_foreign_key": {
      const constraintName =
        action.constraintName ?? `fk_${action.table}_${action.column}`;
      return `ALTER TABLE ${action.table} ADD CONSTRAINT ${constraintName} FOREIGN KEY (${action.column}) REFERENCES ${action.referencesTable}(${action.referencesColumn}) ON DELETE ${action.onDelete};`;
    }
    default:
      return "-- Unknown action";
  }
}

/**
 * Generates the DOWN (rollback) SQL for a migration action.
 */
function generateDownSql(action: MigrationAction, dialect: string): string {
  switch (action.action) {
    case "add_column":
      return `ALTER TABLE ${action.table} DROP COLUMN ${action.column};`;
    case "drop_column":
      return `-- Cannot automatically reverse DROP COLUMN for ${action.table}.${action.column}\n-- ALTER TABLE ${action.table} ADD COLUMN ${action.column} <type>;`;
    case "rename_column":
      return `ALTER TABLE ${action.table} RENAME COLUMN ${action.newName} TO ${action.oldName};`;
    case "modify_column":
      return `-- Cannot automatically reverse MODIFY COLUMN for ${action.table}.${action.column}\n-- Manual reversal required`;
    case "create_table":
      return `DROP TABLE IF EXISTS ${action.table};`;
    case "drop_table":
      return `-- Cannot automatically reverse DROP TABLE ${action.table}\n-- Manual recreation required`;
    case "rename_table":
      if (dialect === "mysql") {
        return `RENAME TABLE ${action.newName} TO ${action.oldName};`;
      }
      return `ALTER TABLE ${action.newName} RENAME TO ${action.oldName};`;
    case "add_index":
      if (dialect === "mysql")
        return "DROP INDEX " + action.name + " ON " + action.table + ";";
      return `DROP INDEX ${action.name};`;
    case "drop_index":
      return `-- Cannot automatically reverse DROP INDEX ${action.name}\n-- Manual recreation required`;
    case "add_foreign_key": {
      const constraintName =
        action.constraintName ?? `fk_${action.table}_${action.column}`;
      if (dialect === "mysql")
        return (
          "ALTER TABLE " +
          action.table +
          " DROP FOREIGN KEY " +
          constraintName +
          ";"
        );
      return `ALTER TABLE ${action.table} DROP CONSTRAINT ${constraintName};`;
    }
    default:
      return "-- Unknown action";
  }
}

/**
 * Generates migration SQL from a list of actions.
 */
function execute(input: Input, options?: Options): Output {
  const dialect = options?.dialect ?? "standard";
  const actions = input.actions.map((action) => prepare(action, dialect));
  const name = input.name.replace(/[\r\n]+/g, " ");
  const includeTransaction =
    dialect !== "mysql" && (options?.includeTransaction ?? true);
  const includeTimestamp = options?.includeTimestamp ?? true;

  if (!name.trim()) {
    throw createToolError({
      code: EXEC_FAILED,
      message: "Migration name cannot be empty",
    });
  }

  const upStatements = actions.map((a) => generateUpSql(a, dialect));
  const downStatements = actions
    .slice()
    .reverse()
    .map((a) => generateDownSql(a, dialect));

  const header = includeTimestamp
    ? `-- Migration: ${name}\n-- Generated: ${new Date().toISOString()}\n\n`
    : `-- Migration: ${name}\n\n`;

  let upSql: string;
  let downSql: string;

  if (includeTransaction) {
    upSql = `${header}-- Up Migration\nBEGIN;\n\n${upStatements.join("\n\n")}\n\nCOMMIT;`;
    downSql = `-- Down Migration (Rollback)\nBEGIN;\n\n${downStatements.join("\n\n")}\n\nCOMMIT;`;
  } else {
    upSql = `${header}-- Up Migration\n${upStatements.join("\n\n")}`;
    downSql = `-- Down Migration (Rollback)\n${downStatements.join("\n\n")}`;
  }

  if (dialect === "mysql") {
    const warning =
      "-- MySQL DDL commits implicitly. Review each statement before applying it.\n";
    upSql = warning + upSql;
    downSql = warning + downSql;
  }
  // Keep every statement inactive when only part of a rollback is known.
  if (
    actions.some(
      (a) =>
        a.action === "drop_table" ||
        a.action === "drop_index" ||
        a.action === "drop_column" ||
        a.action === "modify_column"
    )
  ) {
    downSql =
      "-- Manual rollback required. Restore missing definitions and data before using this draft.\n" +
      asComments(downSql);
  }

  // A single copy/paste should never apply a change and immediately roll it back.
  const output =
    options?.direction === "down"
      ? downSql
      : options?.direction === "review"
        ? upSql + "\n\n" + asComments(downSql)
        : upSql;

  return {
    output,
    upSql,
    downSql,
    actionCount: actions.length,
  };
}

/**
 * Migration Generator tool.
 * Generates database migration SQL scripts from structured actions.
 */
export const sqlMigrationGenerator = defineTool({
  meta: {
    id: "sql/migration-generator",
    name: "Migration Generator",
    description:
      "Free online SQL migration generator — create database migration scripts with up and down operations from structured actions instantly in your browser. No data is stored. Supports add/drop column, create/drop table, add/drop index, and rename operations.",
    category: "sql",
    subgroup: "Database Tools",
    tier: ToolTier.CLIENT,
    keywords: [
      "sql",
      "migration",
      "generate",
      "alter",
      "schema",
      "database",
      "rollback",
    ],
    examples: [
      {
        title: "Add Email Column Migration",
        description:
          "Generate a migration to add an email column to the users table",
        input: {
          name: "add_email_to_users",
          actions: [
            {
              action: "add_column",
              table: "users",
              column: "email",
              type: "VARCHAR(255)",
              nullable: false,
            },
          ],
        },
        outputKind: "variable",
        output:
          "-- Migration: add_email_to_users\n-- Generated: 2026-01-15T12:00:00.000Z\n\n-- Up Migration\nBEGIN;\n\nALTER TABLE users ADD COLUMN email VARCHAR(255) NOT NULL;\n\nCOMMIT;",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
