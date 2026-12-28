import { describe, it, expect } from "vitest";
import { parse } from "yaml";
import { executeTool } from "../../../src/core/executor";
import { databaseUrlConverter } from "../../../src/tools/sql/database-url-converter";

const password = 'foo "\\bar" #1';
const sample =
  "postgresql://null:" +
  encodeURIComponent(password) +
  "@db.example:5432/001?sslmode=require";

async function convert(targetFormat: string, input = sample): Promise<string> {
  const result = await executeTool<{ output: string }>(
    databaseUrlConverter,
    { input },
    { targetFormat }
  );
  if (!result.success) throw new Error(result.error.message);
  return result.data.output;
}

describe("database configuration examples and downloads", () => {
  it.each(["json", "typeorm"])(
    "serializes quoted fields for %s",
    async (format) => {
      expect(JSON.parse(await convert(format))).toMatchObject({
        password,
        username: "null",
        database: "001",
        ssl: true,
        port: 5432,
      });
    }
  );
  it("preserves leading zeros and the string null in YAML", async () => {
    expect(parse(await convert("yaml"))).toMatchObject({
      database: {
        password,
        username: "null",
        name: "001",
        ssl: true,
        port: 5432,
      },
    });
  });
  it("keeps private connection information out of the Prisma schema", async () => {
    const config = await convert("prisma");
    expect(config).toContain('env("DATABASE_URL")');
    expect(config).not.toContain("db.example");
  });
  it.each(["django", "sequelize", "knex"])(
    "quotes string fields in %s",
    async (format) => {
      const config = await convert(format);
      expect(config).toContain(JSON.stringify(password));
      expect(config).not.toContain("rejectUnauthorized: false");
    }
  );
  it("keeps multiline values within one field", async () => {
    const value = "postgres://demo:first%0Asecond@localhost/example";
    expect((await convert("env", value)).split("\n")).toContain(
      'DB_PASSWORD="first\\nsecond"'
    );
    expect((await convert("spring", value)).split("\n")).toContain(
      "spring.datasource.password=first\\nsecond"
    );
  });
  for (const example of databaseUrlConverter.meta.examples ?? []) {
    it("reproduces " + example.title, async () => {
      const input =
        typeof example.input === "string"
          ? { input: example.input }
          : example.input;
      expect(
        await executeTool(databaseUrlConverter, input, example.options)
      ).toMatchObject({ data: { output: example.output } });
    });
  }
});
