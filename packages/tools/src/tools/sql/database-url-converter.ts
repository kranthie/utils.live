import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Database connection URL to convert"),
});
const optionsSchema = z.object({
  targetFormat: z
    .enum([
      "env",
      "json",
      "yaml",
      "prisma",
      "sequelize",
      "typeorm",
      "knex",
      "django",
      "laravel",
      "spring",
    ])
    .default("env")
    .describe("Target configuration format"),
});
const outputSchema = z.object({
  output: z.string().describe("Converted configuration"),
});

// Preserve string values even when a field looks like a number, contains
// punctuation, or would otherwise span multiple lines in the target.
export function envField(value: string): string {
  if (!/[\s#'"\\]/.test(value)) return value;
  if (value.includes('"') && !/['\r\n]/.test(value)) return "'" + value + "'";
  return JSON.stringify(value);
}

function property(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t")
    .replace(/^ /, "\\ ");
}

function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  const text = input.input.trim();
  if (!text) throw new Error("Input cannot be empty");
  if (/[\r\n]/.test(text)) throw new Error("Enter a single database URL");
  const targetFormat = options?.targetFormat ?? "env";

  // Parse the URL
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text))
    throw new Error("Expected a database URL including its scheme and host.");
  let uri: URL;
  try {
    uri = new URL(text);
  } catch {
    throw new Error(
      "Invalid database URL. Check the host, port and encoded credentials."
    );
  }
  const scheme = uri.protocol.slice(0, -1).split("+")[0]!;
  if (!uri.hostname && scheme !== "sqlite")
    throw new Error("A database host is required.");
  const host = uri.hostname.replace(/^\[|\]$/g, "");
  const username = decodeURIComponent(uri.username);
  const password = decodeURIComponent(uri.password);
  const port = uri.port ? Number(uri.port) : getDefaultPort(scheme);
  const database = decodeURIComponent(uri.pathname.replace(/^\//, ""));
  const params = uri.searchParams;
  const ssl =
    scheme === "rediss" ||
    ["require", "verify-ca", "verify-full"].includes(
      params.get("sslmode") ?? ""
    ) ||
    ["ssl", "tls", "encrypt"].some((key) =>
      /^(?:true|1)$/i.test(params.get(key) ?? "")
    );
  switch (targetFormat) {
    case "env":
      return {
        output: [
          `DATABASE_URL=${envField(text)}`,
          `DB_HOST=${envField(host)}`,
          `DB_PORT=${port}`,
          `DB_NAME=${envField(database)}`,
          `DB_USER=${envField(username)}`,
          `DB_PASSWORD=${envField(password)}`,
          ssl ? "DB_SSL=true" : "",
        ]
          .filter(Boolean)
          .join("\n"),
      };

    case "json":
      return {
        output: JSON.stringify(
          { host, port, database, username, password, ssl, dialect: scheme },
          null,
          2
        ),
      };

    case "yaml":
      return {
        output: [
          `database:`,
          `  host: ${JSON.stringify(host)}`,
          `  port: ${port}`,
          `  name: ${JSON.stringify(database)}`,
          `  username: ${JSON.stringify(username)}`,
          `  password: ${JSON.stringify(password)}`,
          `  ssl: ${ssl}`,
        ].join("\n"),
      };

    case "prisma":
      return {
        output: `datasource db {\n  provider = "${mapToPrismaProvider(scheme)}"\n  url      = env("DATABASE_URL")\n}`,
      };

    case "sequelize":
      return {
        output: `module.exports = {\n  dialect: '${mapToSequelizeDialect(scheme)}',\n  host: ${JSON.stringify(host)},\n  port: ${port},\n  database: ${JSON.stringify(database)},\n  username: ${JSON.stringify(username)},\n  password: ${JSON.stringify(password)},\n  dialectOptions: {\n    ssl: ${ssl ? "{ require: true }" : "false"},\n  },\n};`,
      };

    case "typeorm":
      return {
        output: JSON.stringify(
          {
            type: mapToTypeOrmType(scheme),
            host,
            port,
            database,
            username,
            password,
            ssl,
            synchronize: false,
            logging: false,
          },
          null,
          2
        ),
      };

    case "knex":
      return {
        output: `module.exports = {\n  client: '${mapToKnexClient(scheme)}',\n  connection: {\n    host: ${JSON.stringify(host)},\n    port: ${port},\n    database: ${JSON.stringify(database)},\n    user: ${JSON.stringify(username)},\n    password: ${JSON.stringify(password)},\n    ssl: ${ssl ? "true" : "false"},\n  },\n  pool: { min: 2, max: 10 },\n};`,
      };

    case "django":
      return {
        output: `DATABASES = {\n    'default': {\n        'ENGINE': '${mapToDjangoEngine(scheme)}',\n        'NAME': ${JSON.stringify(database)},\n        'USER': ${JSON.stringify(username)},\n        'PASSWORD': ${JSON.stringify(password)},\n        'HOST': ${JSON.stringify(host)},\n        'PORT': '${port}',\n    }\n}`,
      };

    case "laravel":
      return {
        output: [
          `DB_CONNECTION=${mapToLaravelDriver(scheme)}`,
          `DB_HOST=${envField(host)}`,
          `DB_PORT=${port}`,
          `DB_DATABASE=${envField(database)}`,
          `DB_USERNAME=${envField(username)}`,
          `DB_PASSWORD=${envField(password)}`,
        ].join("\n"),
      };

    case "spring":
      return {
        output: [
          `spring.datasource.url=jdbc:${mapToJdbcScheme(scheme)}://${uri.hostname}:${port}/${encodeURIComponent(database)}${uri.search}`,
          `spring.datasource.username=${property(username)}`,
          `spring.datasource.password=${property(password)}`,
          `spring.datasource.driver-class-name=${mapToJdbcDriver(scheme)}`,
        ].join("\n"),
      };
  }

  return { output: text };
}

function getDefaultPort(s: string): number {
  const m: Record<string, number> = {
    postgresql: 5432,
    postgres: 5432,
    mysql: 3306,
    mongodb: 27017,
    redis: 6379,
    rediss: 6379,
    mssql: 1433,
  };
  return m[s] ?? 0;
}
function mapToPrismaProvider(s: string): string {
  const m: Record<string, string> = {
    postgresql: "postgresql",
    postgres: "postgresql",
    mysql: "mysql",
    sqlite: "sqlite",
    mongodb: "mongodb",
    mssql: "sqlserver",
  };
  return m[s] ?? s;
}
function mapToSequelizeDialect(s: string): string {
  const m: Record<string, string> = {
    postgresql: "postgres",
    postgres: "postgres",
    mysql: "mysql",
    sqlite: "sqlite",
    mssql: "mssql",
  };
  return m[s] ?? s;
}
function mapToTypeOrmType(s: string): string {
  const m: Record<string, string> = {
    postgresql: "postgres",
    postgres: "postgres",
    mysql: "mysql",
    sqlite: "sqlite",
    mssql: "mssql",
    mongodb: "mongodb",
  };
  return m[s] ?? s;
}
function mapToKnexClient(s: string): string {
  const m: Record<string, string> = {
    postgresql: "pg",
    postgres: "pg",
    mysql: "mysql2",
    sqlite: "better-sqlite3",
    mssql: "mssql",
  };
  return m[s] ?? s;
}
function mapToDjangoEngine(s: string): string {
  const m: Record<string, string> = {
    postgresql: "django.db.backends.postgresql",
    postgres: "django.db.backends.postgresql",
    mysql: "django.db.backends.mysql",
    sqlite: "django.db.backends.sqlite3",
  };
  return m[s] ?? `django.db.backends.${s}`;
}
function mapToLaravelDriver(s: string): string {
  const m: Record<string, string> = {
    postgresql: "pgsql",
    postgres: "pgsql",
    mysql: "mysql",
    sqlite: "sqlite",
    mssql: "sqlsrv",
  };
  return m[s] ?? s;
}
function mapToJdbcScheme(s: string): string {
  const m: Record<string, string> = {
    postgresql: "postgresql",
    postgres: "postgresql",
    mysql: "mysql",
    mssql: "sqlserver",
  };
  return m[s] ?? s;
}
function mapToJdbcDriver(s: string): string {
  const m: Record<string, string> = {
    postgresql: "org.postgresql.Driver",
    postgres: "org.postgresql.Driver",
    mysql: "com.mysql.cj.jdbc.Driver",
    mssql: "com.microsoft.sqlserver.jdbc.SQLServerDriver",
  };
  return m[s] ?? "";
}

export const databaseUrlConverter = defineTool({
  meta: {
    id: "sql/database-url-converter",
    name: "Database URL Converter",
    description:
      "Free online database URL converter — transform database connection URLs into env, JSON, YAML, Prisma, Sequelize, TypeORM, Knex, Django, Laravel, and Spring configuration formats instantly in your browser. No data is stored.",
    category: "sql",
    subgroup: "Database Tools",
    tier: ToolTier.CLIENT,
    keywords: [
      "database",
      "url",
      "convert",
      "prisma",
      "typeorm",
      "sequelize",
      "knex",
      "django",
    ],
    examples: [
      {
        title: "PostgreSQL environment variables",
        description:
          "Create an environment file with the URL and individual fields",
        input: "postgresql://admin:secret@localhost:5432/myapp",
        output:
          "DATABASE_URL=postgresql://admin:secret@localhost:5432/myapp\nDB_HOST=localhost\nDB_PORT=5432\nDB_NAME=myapp\nDB_USER=admin\nDB_PASSWORD=secret",
      },
      {
        title: "PostgreSQL to Prisma",
        description: "Reference the connection URL from the environment",
        input: "postgresql://localhost:5432/myapp",
        options: { targetFormat: "prisma" },
        output:
          'datasource db {\n  provider = "postgresql"\n  url      = env("DATABASE_URL")\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
