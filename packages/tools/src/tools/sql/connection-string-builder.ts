import { envField } from "./database-url-converter";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  driver: z
    .enum(["postgresql", "mysql", "mongodb", "redis", "sqlite", "mssql"])
    .default("postgresql")
    .describe("Database driver"),
  host: z.string().default("localhost").describe("Database host"),
  port: z
    .number()
    .int()
    .min(1)
    .max(65535)
    .optional()
    .describe("Port number (uses default if omitted)"),
  database: z.string().default("mydb").describe("Database name"),
  username: z.string().default("").describe("Username"),
  password: z.string().default("").describe("Password"),
  ssl: z.boolean().default(false).describe("Enable SSL"),
  options: z
    .string()
    .default("")
    .describe("Additional options (key=value pairs separated by &)"),
  format: z
    .enum(["uri", "key-value", "env"])
    .default("uri")
    .describe("Output format"),
});
const outputSchema = z.object({
  output: z.string().describe("Connection string"),
});

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  const driver = input.driver;
  const host = input.host || "localhost";
  const port = input.port ?? getDefaultPort(driver);
  const db = input.database || "mydb";
  const user = input.username;
  const pass = input.password;
  const ssl = input.ssl;

  const params = new URLSearchParams(input.options.replace(/^\?/, ""));
  if (ssl) {
    if (
      driver === "postgresql" &&
      !["verify-ca", "verify-full"].includes(params.get("sslmode") ?? "")
    )
      params.set("sslmode", "require");
    if (driver === "mysql" || driver === "mongodb") params.set("ssl", "true");
    if (driver === "mssql") params.set("encrypt", "true");
  }
  function uri(withPort: boolean): string {
    const extra = params.toString();
    const query = extra ? "?" + extra : "";
    if (driver === "sqlite")
      return (
        "sqlite:///" + db.split("/").map(encodeURIComponent).join("/") + query
      );
    const hostname =
      host.includes(":") && !host.startsWith("[") ? "[" + host + "]" : host;
    if (
      /[\s/?#@\\]/.test(host) ||
      (host.startsWith("[") && !host.endsWith("]")) ||
      !URL.canParse("db://" + hostname + "/")
    )
      throw new Error(
        "Enter a hostname or an IP address without a scheme, port or path."
      );
    const auth =
      user || pass
        ? encodeURIComponent(user) +
          (pass ? ":" + encodeURIComponent(pass) : "") +
          "@"
        : "";
    const portSuffix =
      withPort || port !== getDefaultPort(driver) ? ":" + port : "";
    return (
      getScheme(driver, ssl) +
      "://" +
      auth +
      hostname +
      portSuffix +
      "/" +
      encodeURIComponent(db) +
      query
    );
  }
  if (input.format === "uri") return { output: uri(false) };

  if (input.format === "key-value") {
    const parts: string[] = [];
    const escape = (value: string): string =>
      /[;"'\r\n]|^\s|\s$/.test(value)
        ? '"' + value.replaceAll('"', '""') + '"'
        : value;
    if (driver === "mssql") {
      parts.push(`Server=${escape(host)},${port}`);
      parts.push(`Database=${escape(db)}`);
      if (user) parts.push(`User Id=${escape(user)}`);
      if (pass) parts.push(`Password=${escape(pass)}`);
      if (ssl) parts.push("Encrypt=true");
    } else {
      parts.push(`Host=${escape(host)}`);
      parts.push(`Port=${port}`);
      parts.push(`Database=${escape(db)}`);
      if (user) parts.push(`User=${escape(user)}`);
      if (pass) parts.push(`Password=${escape(pass)}`);
    }
    return { output: parts.join("; ") + ";" };
  }

  if (input.format === "env") {
    const prefix = driver
      .toUpperCase()
      .replace("POSTGRESQL", "DB")
      .replace("MYSQL", "DB")
      .replace("MSSQL", "DB");
    const lines = [
      `${prefix}_HOST=${envField(host)}`,
      `${prefix}_PORT=${port}`,
      `${prefix}_NAME=${envField(db)}`,
      `${prefix}_USER=${envField(user)}`,
      `${prefix}_PASSWORD=${envField(pass)}`,
    ];
    if (ssl) lines.push(`${prefix}_SSL=true`);
    // Also include full URL
    lines.push("DATABASE_URL=" + envField(uri(true)));
    return { output: lines.join("\n") };
  }

  return { output: "" };
}

function getScheme(driver: string, ssl: boolean): string {
  const map: Record<string, string> = {
    postgresql: "postgresql",
    mysql: "mysql",
    mongodb: "mongodb",
    redis: ssl ? "rediss" : "redis",
    sqlite: "sqlite",
    mssql: "mssql",
  };
  return map[driver] ?? driver;
}

function getDefaultPort(driver: string): number {
  const map: Record<string, number> = {
    postgresql: 5432,
    mysql: 3306,
    mongodb: 27017,
    redis: 6379,
    sqlite: 0,
    mssql: 1433,
  };
  return map[driver] ?? 0;
}

export const connectionStringBuilder = defineTool({
  meta: {
    id: "sql/connection-string-builder",
    name: "Connection String Builder",
    description:
      "Free online database connection string builder — generate PostgreSQL, MySQL, MongoDB, Redis, SQLite, and MSSQL connection URIs from parameters instantly in your browser. No data is stored. Supports URI, key-value, and environment variable output formats.",
    category: "sql",
    subgroup: "Database Tools",
    tier: ToolTier.CLIENT,
    keywords: [
      "sql",
      "connection",
      "string",
      "builder",
      "database",
      "uri",
      "dsn",
    ],
    ui: { outputLanguage: "plaintext" },
    examples: [
      {
        title: "PostgreSQL Connection URI",
        description:
          "Build a PostgreSQL connection URI with credentials and SSL",
        input: {
          driver: "postgresql",
          host: "db.example.com",
          port: 5432,
          database: "myapp",
          username: "admin",
          password: "secret",
          ssl: true,
        },
        output:
          "postgresql://admin:secret@db.example.com/myapp?sslmode=require",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
