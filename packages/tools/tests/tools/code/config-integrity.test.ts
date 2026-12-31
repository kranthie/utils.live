import { parse } from "acorn";
import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  sqlToTypescript,
  semverBumper,
  envGenerator,
  envParser,
  envValidator,
  packageJsonMerger,
  packageJsonValidator,
  babelConfigGenerator,
  eslintConfigGenerator,
  tsconfigGenerator,
  editorconfigGenerator,
  prettierConfigGenerator,
  codeToImage,
} from "../../../src/tools/code";

describe("database interfaces", () => {
  it("respects decimal commas, composite keys, array suffixes and text in defaults", async () => {
    const input =
      "CREATE TABLE line_items (order_id BIGINT, sequence INT, total DECIMAL(12, 2) NOT NULL, label TEXT DEFAULT 'a, NOT NULL', tags TEXT[], PRIMARY KEY (order_id,sequence))";
    expect(
      await executeTool(
        sqlToTypescript,
        { input },
        { preciseNumbersAsStrings: true }
      )
    ).toMatchObject({
      data: {
        output: [
          "// Generated from SQL CREATE TABLE statements",
          "",
          "export interface LineItems {",
          "  orderId: string;",
          "  sequence: number;",
          "  total: string;",
          "  label: string | null;",
          "  tags?: string[] | null;",
          "}",
        ].join("\n"),
      },
    });
  });
  it("quotes properties that are not TypeScript identifiers", async () => {
    const result = await executeTool<{ output: string }>(sqlToTypescript, {
      input:
        'CREATE TABLE labels ("full-name" TEXT, [first name] TEXT NOT NULL)',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.output).toContain('"full-name"?: string | null;');
      expect(result.data.output).toContain('"first name": string;');
    }
  });
  it("reports property collisions and lets users keep the SQL spelling", async () => {
    const input = "CREATE TABLE users (client_id INT, clientId TEXT)";
    expect((await executeTool(sqlToTypescript, { input })).success).toBe(false);
    expect(
      (await executeTool(sqlToTypescript, { input }, { camelCase: false }))
        .success
    ).toBe(true);
  });
});

describe("manifest checks and versioning", () => {
  it.each([
    ["v1.0.0-beta.2+build.20", "major", "1.0.0"],
    ["1.2.0-rc.1", "minor", "1.2.0"],
    ["1.2.3-beta-test.9", "prerelease", "1.2.3-beta-test.10"],
    ["1.2.3-edge.1a", "prerelease", "1.2.3-edge.1a.0"],
    [
      "1.2.3-alpha.9007199254740993",
      "prerelease",
      "1.2.3-alpha.9007199254740994",
    ],
    ["1.2.9007199254740993", "patch", "1.2.9007199254740994"],
  ])(
    "increments %s using %s without rounding or truncating",
    async (input, bump, expected) => {
      const result = await executeTool<{ output: string }>(
        semverBumper,
        { input },
        { bump }
      );
      expect(result.success).toBe(true);
      if (result.success)
        expect(result.data.output.split("\n").at(-1)).toBe("v" + expected);
    }
  );
  it.each([
    "01.2.3",
    "1.2.3-pre..4",
    "1.2.3-05",
    "1.2.3+space here",
    "1.2.3junk",
  ])("rejects malformed version %s in both tools", async (input) => {
    expect((await executeTool(semverBumper, { input })).success).toBe(false);
    const report = await executeTool<{ output: string }>(packageJsonValidator, {
      input: JSON.stringify({ name: "demo", version: input }),
    });
    expect(report.success).toBe(true);
    if (report.success)
      expect(report.data.output).toContain("must follow semver");
  });
  it("validates a supplied prerelease label", async () => {
    expect(
      (
        await executeTool(
          semverBumper,
          { input: "1.0.1" },
          { bump: "prepatch", prerelease: "rc..a" }
        )
      ).success
    ).toBe(false);
  });
  it("reports malformed script and dependency maps", async () => {
    const result = await executeTool<{ output: string }>(packageJsonValidator, {
      input:
        '{"name":"demo","version":"1.0.0","scripts":{"build":2},"dependencies":[]}',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.output).toContain("'scripts.build' must be a string");
      expect(result.data.output).toContain("'dependencies' must be an object");
    }
  });
  it.each(["null", "[]", "true"])(
    "requires object manifests instead of %s",
    async (input) => {
      expect(
        (await executeTool(packageJsonMerger, { input1: "{}", input2: input }))
          .success
      ).toBe(false);
      expect((await executeTool(packageJsonValidator, { input })).success).toBe(
        false
      );
    }
  );
  it.each([
    ['{"scripts":{"demo":"a","demo":"b"}}', "Duplicate field demo"],
    ['{"id":9007199254740993}', "preserve its digits"],
    ['{"rate":0.10000000000000001}', "preserve its digits"],
    ['{"min":1e-400}', "preserve its digits"],
    ['{"limit":1e999}', "preserve its digits"],
  ])("declines ambiguous data in %s", async (input2, message) => {
    const result = await executeTool(packageJsonMerger, {
      input1: "{}",
      input2,
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.message).toContain(message);
  });
  it("preserves unusual property names and records their correct ownership", async () => {
    const result = await executeTool<{ original: string; modified: string }>(
      packageJsonMerger,
      { input1: "{}", input2: '{"__proto__":{"v":1},"constructor":"test"}' }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.original).toContain('"__proto__"');
      expect(result.data.modified).toContain(
        "Added keys: __proto__, constructor"
      );
    }
  });
  const manifests = {
    input1: '{"dependencies":{"lib":"^1.0.0"}}',
    input2: '{"dependencies":{"lib":"^2.0.0","new":"*"}}',
  };
  it.each([
    ["base", "^1.0.0"],
    ["overlay", "^2.0.0"],
  ])("reports nested conflicts while keeping %s", async (conflicts, chosen) => {
    const result = await executeTool<{ original: string; modified: string }>(
      packageJsonMerger,
      manifests,
      { conflicts }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      expect(JSON.parse(result.data.original)).toEqual({
        dependencies: { lib: chosen, new: "*" },
      });
      expect(result.data.modified).toContain("dependencies.lib");
    }
  });
  it("allows strict conflict checks", async () => {
    expect(
      (await executeTool(packageJsonMerger, manifests, { conflicts: "error" }))
        .success
    ).toBe(false);
  });
});

describe("environment files", () => {
  it.each([
    ["react", "VITE_API_URL"],
    ["node", "PORT="],
    ["django", "DJANGO_SETTINGS_MODULE"],
    ["rails", "RAILS_ENV="],
    ["laravel", "APP_ENV="],
    ["spring", "SPRING_APPLICATION_NAME"],
  ])("uses %s template settings", async (framework, variable) => {
    const result = await executeTool<{ output: string }>(envGenerator, {
      framework,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.output).toContain(variable);
      expect(result.data.output).not.toContain("NEXT_PUBLIC_");
    }
  });
  it("builds a blank example file without assigning even non-secret values", async () => {
    const result = await executeTool<{ output: string }>(envGenerator, {
      framework: "nextjs",
      auth: true,
      database: "postgresql",
      keysOnly: true,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.output).toContain("DATABASE_URL=");
      expect(result.data.output).not.toMatch(/^[A-Z_]+=.+/m);
    }
  });
  it("understands exports, hash signs, multiline values and duplicate keys", async () => {
    const input =
      '# note\nexport NAME="Alice # Smith"  # owner\nURL=localhost/path?a=b\nNOTE="first\n# second"\nURL=last\n__proto__=ok';
    const result = await executeTool<{ output: string }>(envParser, { input });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(JSON.parse(result.data.output)).toEqual({
        variables: {
          NAME: "Alice # Smith",
          URL: "last",
          NOTE: "first\n# second",
          ["__proto__"]: "ok",
        },
        comments: 1,
        count: 4,
        keys: ["NAME", "URL", "NOTE", "__proto__"],
        warnings: ["Line 6: Duplicate key URL. The last value wins."],
      });
    }
  });
  it("masks non-empty variables while preserving empty values", async () => {
    const r = await executeTool<{ output: string }>(
      envParser,
      { input: 'NAME="Alice"\nBLANK=' },
      { maskValues: true }
    );
    expect(r.success).toBe(true);
    if (r.success)
      expect(JSON.parse(r.data.output)).toMatchObject({
        variables: { NAME: "[hidden]", BLANK: "" },
      });
  });
  it("reports physical lines after multiline entries, with no false warnings for inline comments", async () => {
    const input =
      '\nexport NAME="hello\nworld" # message\nPORT=8080 # listener\nEMPTY= # key\nNAME=other\nnot_a_real_value';
    const r = await executeTool<{ output: string }>(envValidator, { input });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.output).toContain("Warnings: 2");
      expect(r.data.output).toContain("Line 5: Empty value");
      expect(r.data.output).toContain("Line 6: Duplicate key");
      expect(r.data.output).toContain("Line 7: Missing '=' sign");
      expect(r.data.output).not.toContain("not_a_real_value");
    }
  });
});

describe("generated settings", () => {
  it.each(["none", "react", "nextjs", "vue", "node"])(
    "produces syntactically valid flat modules for %s without running generated instructions",
    async (framework) => {
      const r = await executeTool<{ output: string }>(eslintConfigGenerator, {
        framework,
      });
      expect(r.success).toBe(true);
      if (r.success) {
        const text = r.data.output;
        expect(() =>
          parse(text, { ecmaVersion: "latest", sourceType: "module" })
        ).not.toThrow();
        expect(text).toContain("@typescript-eslint/no-unused-vars");
        if (framework === "react" || framework === "nextjs")
          expect(text).toContain("reactHooks.configs.recommended.rules");
        if (framework === "nextjs")
          expect(text).toContain("next.configs.recommended.rules");
        if (framework === "vue")
          expect(text).toContain("vue.configs['flat/recommended']");
        if (framework === "node") expect(text).toContain("globals.node");
      }
    }
  );
  it("honors legacy strictness and disables duplicate TypeScript rules", async () => {
    const r = await executeTool<{ output: string }>(eslintConfigGenerator, {
      format: "legacy",
      style: "strict",
    });
    expect(r.success).toBe(true);
    if (r.success)
      expect(JSON.parse(r.data.output)).toMatchObject({
        rules: {
          "no-console": "error",
          "no-unused-vars": "off",
          "@typescript-eslint/no-unused-vars": "error",
        },
      });
  });
  it("includes both server and browser targets with explicit decorator options", async () => {
    const r = await executeTool<{ output: string }>(babelConfigGenerator, {
      env: "universal",
      targets: "last 2 versions",
      decorators: true,
    });
    expect(r.success).toBe(true);
    if (r.success)
      expect(JSON.parse(r.data.output)).toMatchObject({
        presets: [
          [
            "@babel/preset-env",
            { targets: { node: "current", browsers: "last 2 versions" } },
          ],
        ],
        plugins: [
          ["@babel/plugin-proposal-decorators", { legacy: true }],
          ["@babel/plugin-proposal-class-properties", { loose: true }],
        ],
      });
  });
  it("uses one consistent source root, output and library version", async () => {
    const r = await executeTool<{ output: string }>(tsconfigGenerator, {
      rootDir: "./client/",
      outDir: "build",
      paths: true,
      target: "ES2020",
      framework: "node",
    });
    expect(r.success).toBe(true);
    if (r.success)
      expect(JSON.parse(r.data.output)).toMatchObject({
        compilerOptions: {
          rootDir: "./client",
          outDir: "./build",
          lib: ["ES2020"],
          paths: { "@/*": ["./client/*"] },
        },
        include: ["client"],
        exclude: ["node_modules", "build"],
      });
  });
  it("overrides global tabs for YAML", async () => {
    const r = await executeTool<{ output: string }>(editorconfigGenerator, {
      indentStyle: "tab",
    });
    expect(r.success).toBe(true);
    if (r.success)
      expect(r.data.output).toContain(
        "[*.{json,yml,yaml}]\nindent_style = space\nindent_size = 2"
      );
  });
  it("declines fractional widths", async () => {
    expect(
      (await executeTool(prettierConfigGenerator, { tabWidth: 2.5 })).success
    ).toBe(false);
    expect(
      (await executeTool(editorconfigGenerator, { indentSize: 2.5 })).success
    ).toBe(false);
  });
  it("starts line numbers at the source offset and lets authors hide them", async () => {
    const input = { input: "a()\rb()" };
    const numbers = await executeTool<{ output: string }>(codeToImage, input, {
      firstLine: 142,
    });
    const plain = await executeTool<{ output: string }>(codeToImage, input, {
      showLineNumbers: false,
    });
    expect(numbers.success && plain.success).toBe(true);
    if (numbers.success && plain.success) {
      expect(numbers.data.output).toContain(">143</span>");
      expect(plain.data.output).not.toContain("user-select:none");
    }
  });
});
