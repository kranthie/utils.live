import type { ToolUIConfig } from "@utils-live/tools/constants";

type Artifact = {
  language: string;
  extension?: ToolUIConfig["downloadFormat"];
};

function configFormat(target: unknown): Artifact {
  switch (target) {
    case "json":
    case "typeorm":
      return { language: "json" };
    case "yaml":
      return { language: "yaml" };
    case "knex":
    case "sequelize":
      return { language: "javascript" };
    case "django":
      return { language: "python" };
    case "prisma":
      return { language: "plaintext", extension: "prisma" };
    case "spring":
      return { language: "ini", extension: "properties" };
    default:
      return { language: "ini", extension: "env" };
  }
}

export function codeLanguage(value: unknown): string | undefined {
  switch (value) {
    case "javascript":
    case "typescript":
    case "python":
    case "css":
    case "html":
    case "xml":
    case "json":
    case "sql":
      return value;
  }
}

/** Resolve a choice using the same fields for examples, editor and download. */
export function resultFormat(
  id: string,
  fields: Record<string, unknown>,
  result?: string,
  detectedFormat?: unknown
): Artifact | undefined {
  const { format } = fields;
  switch (id) {
    case "image/placeholder-image":
      return format === "url"
        ? { language: "plaintext", extension: "txt" }
        : undefined;
    case "api/request-builder":
      return {
        language: !format || format === "fetch" ? "javascript" : "shell",
      };
    case "api/curl-converter":
      switch (fields.target) {
        case "python-requests":
          return { language: "python" };
        case "php-curl":
          return { language: "php" };
        case "go":
        case "rust":
          return { language: fields.target };
        default:
          return { language: "javascript" };
      }
    case "code/eslint-config-generator":
      return { language: format === "legacy" ? "json" : "javascript" };
    case "code/env-generator":
      return {
        language: "ini",
        extension: fields.keysOnly === true ? "env.example" : "env",
      };
    case "code/prettier-config-generator":
    case "code/babel-config-generator":
      return {
        language:
          format === "js" ? "javascript" : format === "yaml" ? "yaml" : "json",
      };
    case "code/comment-stripper":
    case "code/batch-minify": {
      const language = codeLanguage(
        id === "code/comment-stripper"
          ? (detectedFormat ?? fields.language)
          : (detectedFormat ?? format)
      );
      return language ? { language } : undefined;
    }
    case "sql/database-url-converter":
      return configFormat(fields.targetFormat);
    case "sql/connection-string-builder":
      return format === "env"
        ? { language: "ini", extension: "env" }
        : undefined;
    case "sql/mongodb-query-builder":
      return { language: format === "python" ? "python" : "javascript" };
    case "sql/elasticsearch-query-builder":
      return {
        language:
          format === "curl" ? "shell" : format === "python" ? "python" : "json",
      };
    case "sql/redis-command-builder":
      if (format === "python") return { language: "python" };
      if (format === "node-redis" || format === "ioredis")
        return { language: "javascript" };
      return;
    case "jwt/saml-decoder":
      if (result && !result.trimStart().startsWith("<"))
        return { language: "plaintext" };
      return;
    case "communication/teams-formatter":
      return { language: format === "adaptive-card" ? "json" : "markdown" };
    case "communication/telegram-formatter":
      return { language: fields.mode === "markdown" ? "markdown" : "html" };
    case "legal/copyright-notice-generator":
      return format === "html" ? { language: "html" } : undefined;
  }
}
