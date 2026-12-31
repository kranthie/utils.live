import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  framework: z
    .enum(["none", "react", "nextjs", "vue", "node"])
    .default("none")
    .describe("Framework"),
  typescript: z.boolean().default(true).describe("TypeScript support"),
  prettier: z.boolean().default(true).describe("Prettier integration"),
  style: z
    .enum(["recommended", "strict", "relaxed"])
    .default("recommended")
    .describe("Rule strictness"),
  format: z
    .enum(["flat", "legacy"])
    .default("flat")
    .describe("Config format (flat = eslint.config.js)"),
});

const outputSchema = z.object({
  output: z.string().describe("Generated ESLint config"),
});

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  const rules: Record<string, unknown> = {};
  if (input.style === "strict") {
    rules["no-console"] = "error";
    rules["no-unused-vars"] = "error";
    rules["no-var"] = "error";
    rules["prefer-const"] = "error";
  } else if (input.style === "relaxed") {
    rules["no-console"] = "warn";
    rules["no-unused-vars"] = ["warn", { argsIgnorePattern: "^_" }];
  } else {
    rules["no-console"] = "warn";
    rules["no-unused-vars"] = ["error", { argsIgnorePattern: "^_" }];
    rules["prefer-const"] = "error";
  }

  const react = input.framework === "react" || input.framework === "nextjs";
  const vue = input.framework === "vue";
  const server = input.framework === "node" || input.framework === "nextjs";
  const browser = react || vue;
  const unused = rules["no-unused-vars"];
  if (input.format === "flat") {
    const imports = ["import js from '@eslint/js';"];
    const configs = ["js.configs.recommended"];
    if (input.typescript) {
      imports.push("import tseslint from 'typescript-eslint';");
      configs.push("...tseslint.configs.recommended");
    }
    if (server || browser) {
      imports.push("import globals from 'globals';");
      const globals = [
        ...(browser ? ["...globals.browser"] : []),
        ...(server ? ["...globals.node"] : []),
      ];
      configs.push(
        "{ languageOptions: { globals: { " + globals.join(", ") + " } } }"
      );
    }
    if (react) {
      imports.push(
        "import react from 'eslint-plugin-react';",
        "import reactHooks from 'eslint-plugin-react-hooks';"
      );
      configs.push(
        [
          "{",
          "  files: ['**/*.{js,jsx,ts,tsx}'],",
          "  plugins: { react, 'react-hooks': reactHooks },",
          "  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },",
          "  settings: { react: { version: 'detect' } },",
          "  rules: { ...react.configs.recommended.rules, ...reactHooks.configs.recommended.rules, 'react/react-in-jsx-scope': 'off' },",
          "}",
        ].join("\n")
      );
    }
    if (input.framework === "nextjs") {
      imports.push("import next from '@next/eslint-plugin-next';");
      configs.push(
        "{ plugins: { '@next/next': next }, rules: { ...next.configs.recommended.rules } }"
      );
    }
    if (vue) {
      imports.push("import vue from 'eslint-plugin-vue';");
      configs.push("...vue.configs['flat/recommended']");
      if (input.typescript)
        configs.push(
          "{ files: ['**/*.vue'], languageOptions: { parserOptions: { parser: tseslint.parser } } }"
        );
    }
    configs.push(JSON.stringify({ rules }, null, 2));
    if (input.typescript) {
      configs.push(
        JSON.stringify(
          {
            files: ["**/*.{ts,tsx,mts,cts}"],
            rules: {
              "no-unused-vars": "off",
              "@typescript-eslint/no-unused-vars": unused,
            },
          },
          null,
          2
        )
      );
    }
    if (input.prettier) {
      imports.push("import prettier from 'eslint-config-prettier';");
      configs.push("prettier");
    }
    const body = configs.map((c) => "  " + c.replaceAll("\n", "\n  ") + ",");
    return {
      output: [...imports, "", "export default [", ...body, "];"].join("\n"),
    };
  }

  // Legacy format
  const config: Record<string, unknown> = {};
  const exts: string[] = ["eslint:recommended"];
  if (input.typescript) exts.push("plugin:@typescript-eslint/recommended");
  if (vue) exts.push("plugin:vue/vue3-recommended");
  if (react)
    exts.push("plugin:react/recommended", "plugin:react-hooks/recommended");
  if (input.framework === "nextjs") exts.push("next/core-web-vitals");
  if (input.prettier) exts.push("prettier");

  config.extends = exts;
  config.parser = vue
    ? "vue-eslint-parser"
    : input.typescript
      ? "@typescript-eslint/parser"
      : undefined;
  if (vue && input.typescript)
    config.parserOptions = { parser: "@typescript-eslint/parser" };
  config.plugins = input.typescript ? ["@typescript-eslint"] : [];
  config.env = {
    browser: browser || input.framework === "none",
    es2022: true,
    node: server || input.framework === "none",
  };
  config.rules = input.typescript
    ? {
        ...rules,
        "no-unused-vars": "off",
        "@typescript-eslint/no-unused-vars": unused,
      }
    : rules;

  return { output: JSON.stringify(config, null, 2) };
}

export const eslintConfigGenerator = defineTool({
  meta: {
    id: "code/eslint-config-generator",
    name: "ESLint Config Generator",
    description:
      "Free online ESLint config generator — create flat or legacy ESLint configuration with TypeScript, React, Vue, Prettier integration, and rule strictness presets instantly in your browser. No data is stored.",
    category: "code",
    subgroup: "Config Generators",
    tier: ToolTier.CLIENT,
    keywords: [
      "eslint",
      "config",
      "lint",
      "generate",
      "javascript",
      "typescript",
    ],
    examples: [
      {
        title: "TypeScript + Prettier config",
        description:
          "Generate a flat ESLint config for TypeScript with Prettier",
        input: {
          framework: "none",
          typescript: true,
          prettier: true,
          style: "recommended",
          format: "flat",
        },
        output:
          'import js from \'@eslint/js\';\nimport tseslint from \'typescript-eslint\';\nimport prettier from \'eslint-config-prettier\';\n\nexport default [\n  js.configs.recommended,\n  ...tseslint.configs.recommended,\n  {\n    "rules": {\n      "no-console": "warn",\n      "no-unused-vars": [\n        "error",\n        {\n          "argsIgnorePattern": "^_"\n        }\n      ],\n      "prefer-const": "error"\n    }\n  },\n  {\n    "files": [\n      "**/*.{ts,tsx,mts,cts}"\n    ],\n    "rules": {\n      "no-unused-vars": "off",\n      "@typescript-eslint/no-unused-vars": [\n        "error",\n        {\n          "argsIgnorePattern": "^_"\n        }\n      ]\n    }\n  },\n  prettier,\n];',
      },
    ],
    ui: { outputLanguage: "javascript" },
  },
  inputSchema,
  outputSchema,
  execute,
});
