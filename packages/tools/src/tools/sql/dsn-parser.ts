import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("DSN (Data Source Name) string to parse"),
});
const outputSchema = z.object({
  output: z.string().describe("Parsed DSN as JSON"),
});

function readPort(port: string | undefined): number {
  if (port === undefined) return 0;
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
    throw new Error("Enter a port number from 1 to 65535.");
  return Number(port);
}

// ODBC escapes a closing brace as two braces. ADO.NET uses doubled
// quote characters. Only semicolons outside those fields separate keys.
function readSettings(text: string, odbc: boolean): Record<string, string> {
  const params = Object.create(null) as Record<string, string>;
  let i = 0;
  while (i < text.length) {
    if (text[i] === ";" || /\s/.test(text[i]!)) {
      i++;
      continue;
    }
    const start = i;
    while (i < text.length && text[i] !== "=" && text[i] !== ";") i++;
    const name = text.slice(start, i).trim().toLowerCase();
    if (!name || text[i] !== "=")
      throw new Error("Expected a key=value setting.");
    if (Object.hasOwn(params, name))
      throw new Error(
        "Duplicate connection setting. Keep only one value per key."
      );
    i++;
    while (i < text.length && /\s/.test(text[i]!)) i++;
    const opening = text[i];
    const close =
      odbc && opening === "{"
        ? "}"
        : !odbc && (opening === "'" || opening === '"')
          ? opening
          : undefined;
    if (!close) {
      const first = i;
      while (i < text.length && text[i] !== ";") i++;
      params[name] = text.slice(first, i).trim();
      continue;
    }
    const first = ++i;
    while (i < text.length) {
      if (text[i] !== close) {
        i++;
        continue;
      }
      if (text[i + 1] === close) {
        i += 2;
        continue;
      }
      break;
    }
    if (i === text.length)
      throw new Error(
        "Unclosed connection setting. Check the braces or quotes."
      );
    params[name] = text.slice(first, i).replaceAll(close + close, close);
    i++;
    while (i < text.length && /\s/.test(text[i]!)) i++;
    if (i < text.length && text[i] !== ";")
      throw new Error("Expected a semicolon after a connection setting.");
  }
  return params;
}

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  const text = input.input.trim();
  if (!text) throw new Error("Input cannot be empty");

  // Try PHP-style DSN: driver:host=x;port=y;dbname=z
  // Check JDBC before the generic PDO prefix. Both start with a word and a colon.
  if (/^jdbc:/i.test(text)) {
    const match = text.match(/^jdbc:([a-z][a-z0-9+.-]*):\/\/(.+)$/i);
    if (!match) throw new Error("Expected a JDBC URL with a driver and host.");
    const url = new URL(text.slice(5));
    if (!url.hostname) throw new Error("A JDBC host is required.");
    const parameters = Object.create(null) as Record<string, string | string[]>;
    url.searchParams.forEach((value, key) => {
      const previous = parameters[key];
      if (previous === undefined) parameters[key] = value;
      else if (Array.isArray(previous)) previous.push(value);
      else parameters[key] = [previous, value];
    });
    return {
      output: JSON.stringify(
        {
          driver: match[1]!,
          host: url.hostname.replace(/^\[|\]$/g, ""),
          port: readPort(url.port || undefined),
          database: decodeURIComponent(url.pathname.replace(/^\//, "")),
          parameters,
          format: "jdbc",
        },
        null,
        2
      ),
    };
  }

  const phpMatch = text.match(/^(\w+):(?!\/\/)(.+)$/);
  if (phpMatch) {
    const driver = phpMatch[1]!;
    const rest = phpMatch[2]!;
    const params = Object.create(null) as Record<string, string>;
    if (driver.toLowerCase() === "sqlite") params.dbname = rest;
    else
      for (const pair of rest.split(";")) {
        if (!pair.trim()) continue;
        const eqIdx = pair.indexOf("=");
        const name = pair.slice(0, eqIdx).trim();
        if (eqIdx < 0 || !name)
          throw new Error("Use a PDO key=value pair after the driver name.");
        if (Object.hasOwn(params, name))
          throw new Error("Duplicate PDO field. Keep only one value per key.");
        params[name] = pair.slice(eqIdx + 1).trim();
      }

    if (!Object.keys(params).length)
      throw new Error("Use a PDO key=value pair after the driver name.");
    const result = {
      driver,
      host: params["host"] || params["server"] || "",
      port: readPort(params["port"]),
      database:
        params["dbname"] || params["database"] || params["DatabaseName"] || "",
      charset: params["charset"] || "",
      parameters: params,
      format: "php-pdo",
    };
    return { output: JSON.stringify(result, null, 2) };
  }

  const odbc = /(?:^|;)\s*(?:driver|dsn)\s*=/i.test(text);
  if (odbc || /(?:^|;)\s*(?:host|server|data source)\s*=/i.test(text)) {
    const params = readSettings(text, odbc);
    const result = {
      driver: params["driver"] || params["dsn"] || "",
      host: params["server"] || params["host"] || params["data source"] || "",
      port: readPort(params["port"]),
      database:
        params["database"] ||
        params["initial catalog"] ||
        params["dbname"] ||
        "",
      username: params["uid"] || params["user id"] || params["user"] || "",
      password: params["pwd"] || params["password"] || "",
      parameters: params,
      format: odbc ? "odbc" : "ado.net",
    };
    return { output: JSON.stringify(result, null, 2) };
  }

  throw new Error(
    "Enter a PHP PDO, ODBC or ADO.NET connection string, or a JDBC URL."
  );
}

export const dsnParser = defineTool({
  meta: {
    id: "sql/dsn-parser",
    name: "DSN Parser",
    description:
      "Free online DSN parser — parse PHP PDO, JDBC, ODBC, and ADO.NET data source name strings into structured components instantly in your browser. No data is stored. Extracts driver, host, port, database, and connection parameters.",
    category: "sql",
    subgroup: "Database Tools",
    tier: ToolTier.CLIENT,
    keywords: [
      "dsn",
      "parse",
      "data source",
      "database",
      "connection",
      "odbc",
      "jdbc",
      "pdo",
    ],
    examples: [
      {
        title: "PHP PDO DSN",
        description: "Parse a PHP PDO-style data source name string",
        input: "mysql:host=localhost;port=3306;dbname=myapp;charset=utf8mb4",
        output:
          '{\n  "driver": "mysql",\n  "host": "localhost",\n  "port": 3306,\n  "database": "myapp",\n  "charset": "utf8mb4",\n  "parameters": {\n    "host": "localhost",\n    "port": "3306",\n    "dbname": "myapp",\n    "charset": "utf8mb4"\n  },\n  "format": "php-pdo"\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
