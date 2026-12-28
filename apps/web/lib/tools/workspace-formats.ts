import type { MonacoLanguage, ToolUIConfig } from "@utils-live/tools/constants";

// Resolved during static export, so the browser only receives its own tool's
// formats. Inputs and outputs are independent: a validator's report can be
// JSON even if its input is SQL, and an SVG preview still exports XML.
const input: Record<string, MonacoLanguage> = {
  "json/escape": "plaintext",
  "json/unescape": "plaintext",
  "xml/escape": "plaintext",
  "css/scss-to-css": "scss",
  "css/less-to-css": "less",
  "jwt/jwt-decoder": "plaintext",
  "jwt/jwt-debugger": "plaintext",
  "jwt/jwt-expiry-checker": "plaintext",
  "jwt/paseto-decoder": "plaintext",
  "jwt/oauth-token-decoder": "plaintext",
  "jwt/saml-decoder": "plaintext",
  "web/csp-validator": "plaintext",
  "web/security-headers-check": "plaintext",
  "web/sri-hash-generator": "plaintext",
  "sql/csv-to-sql-insert": "csv",
  "sql/dsn-parser": "plaintext",
  "sql/database-url-converter": "plaintext",
  "sql/escape": "plaintext",
  "sql/explain-visualizer": "plaintext",
  "communication/telegram-formatter": "markdown",
  "communication/teams-formatter": "html",
  "markdown/rst-to-md": "plaintext",
  "markdown/asciidoc-to-md": "plaintext",
  "markdown/textile-to-md": "plaintext",
  "yaml/diff": "yaml",
  "xml/diff": "xml",
  "api/openapi-merger": "json",
  "feeds/feed-merger": "json",
  "data/ini-formatter": "ini",
  "data/ini-validator": "ini",
  "data/ini-to-json": "ini",
  "data/json-to-toml": "json",
  "data/json-to-ini": "json",
  "data/jsonc-stripper": "jsonc",
  "data/ndjson-parser": "ndjson",
  "data/json-to-ndjson": "json",
  "data/json5-to-json": "jsonc",
  "code/env-parser": "ini",
  "code/env-validator": "ini",
  "code/graphql-formatter": "graphql",
  "code/graphql-minify": "graphql",
  "markdown/from-html": "html",
  "markdown/from-slack": "plaintext",
  "markdown/from-jira": "plaintext",
  "markdown/from-discord": "plaintext",
  "diagram/mermaid-renderer": "mermaid",
  "diagram/mermaid-editor": "mermaid",
  "diagram/json-to-chart": "json",
  "devops/dockerfile-linter": "dockerfile",
  "devops/compose-validator": "yaml",
  "devops/k8s-yaml-validator": "yaml",
  "validation/json-validator": "json",
  "validation/yaml-validator": "yaml",
  "validation/toml-validator": "toml",
  "validation/csv-validator": "csv",
  "validation/html-validator": "html",
  "validation/css-validator": "css",
  "validation/javascript-validator": "javascript",
  "validation/sql-validator": "sql",
  "web/robots-txt-validator": "plaintext",
  "web/sitemap-validator": "xml",
  "feeds/schema-org-validator": "json",
  "feeds/json-ld-editor": "json",
  "feeds/json-feed-parser": "json",
  "feeds/microdata-extractor": "html",
};

const output: Record<string, MonacoLanguage> = {
  "json/escape": "plaintext",
  "json/unescape": "plaintext",
  "xml/escape": "plaintext",
  "text/reading-time": "json",
  "code/dead-code-finder": "plaintext",
  "code/code-complexity": "plaintext",
  "code/env-validator": "markdown",
  "code/package-json-validator": "markdown",
  "git/git-branch-namer": "markdown",
  "network/har-analyzer": "markdown",
  "css/css-to-scss": "scss",
  "css/validator": "plaintext",
  "css/specificity": "plaintext",
  "html/validator": "plaintext",
  "html/to-text": "plaintext",
  "web/sitemap-validator": "plaintext",
  "web/csp-builder": "plaintext",
  "web/csp-validator": "plaintext",
  "web/cors-builder": "plaintext",
  "web/sri-hash-generator": "plaintext",
  "web/hsts-builder": "plaintext",
  "web/permissions-policy-builder": "plaintext",
  "web/security-headers-check": "plaintext",
  "web/xss-filter-tester": "plaintext",
  "jwt/jwt-encoder": "plaintext",
  "jwt/jwt-debugger": "plaintext",
  "jwt/jwt-expiry-checker": "plaintext",
  "jwt/paseto-decoder": "plaintext",
  "jwt/oauth-token-decoder": "plaintext",
  "jwt/saml-decoder": "xml",
  "sql/escape": "plaintext",
  "sql/sql-explainer": "plaintext",
  "sql/dsn-parser": "json",
  "sql/explain-visualizer": "plaintext",
  "sql/index-advisor": "plaintext",
  "sql/database-url-converter": "ini",
  "api/openapi-diff": "json",
  "sql/diff": "json",
  "sql/schema-diff": "json",
  "text/diff": "json",
  "text/semantic-diff": "json",
  "json/diff": "json",
  "datetime/date-difference": "plaintext",
  "json/to-csv": "csv",
  "xml/to-csv": "csv",
  "toml/formatter": "toml",
  "csv/formatter": "csv",
  "csv/filter": "csv",
  "csv/sort": "csv",
  "csv/column-extractor": "csv",
  "csv/deduplicator": "csv",
  "csv/merge": "csv",
  "csv/to-tsv": "tsv",
  "csv/viewer": "plaintext",
  "data/ini-formatter": "ini",
  "data/json-to-ini": "ini",
  "data/json-to-toml": "toml",
  "data/jsonc-stripper": "json",
  "data/ndjson-parser": "json",
  "data/json-to-ndjson": "ndjson",
  "code/env-generator": "ini",
  "code/editorconfig-generator": "ini",
  "code/graphql-formatter": "graphql",
  "code/graphql-minify": "graphql",
  "network/curl-builder": "shell",
  "api/request-builder": "shell",
  "git/git-command-builder": "shell",
  "api/openapi-viewer": "markdown",
  "api/webhook-curl-generator": "markdown",
  "api/cloud-resource-namer": "plaintext",
  "api/gitignore-generator": "plaintext",
  "sql/mongodb-query-builder": "javascript",
  "sql/elasticsearch-query-builder": "json",
  "sql/redis-command-builder": "plaintext",
  "markdown/to-plain-text": "plaintext",
  "markdown/to-slack": "plaintext",
  "markdown/to-bbcode": "plaintext",
  "markdown/to-confluence": "plaintext",
  "markdown/to-jira": "plaintext",
  "markdown/to-discord": "plaintext",
  "markdown/escaper": "plaintext",
  "svg/svg-path-editor": "plaintext",
  "svg/svg-to-data-uri": "plaintext",
  "svg/svg-to-base64": "plaintext",
  "web/robots-txt-generator": "plaintext",
  "web/robots-txt-validator": "plaintext",
  "devops/compose-validator": "markdown",
  "devops/k8s-yaml-validator": "markdown",
  "devops/dockerfile-linter": "markdown",
};

const suffixes: Partial<Record<MonacoLanguage, string[]>> = {
  csv: [".csv", ".tsv"],
  scss: [".scss"],
  less: [".less"],
  toml: [".toml"],
  ini: [".ini", ".env"],
  graphql: [".graphql", ".gql"],
  protobuf: [".proto"],
  jsonc: [".jsonc", ".json5"],
  ndjson: [".ndjson", ".jsonl"],
  mermaid: [".mmd", ".mermaid"],
  dockerfile: [".dockerfile"],
  xml: [".xml", ".svg"],
};

export function workspaceFormats(
  id: string,
  base: ToolUIConfig,
  schema: Record<string, unknown>
): ToolUIConfig {
  const ui = { ...base };
  const category = id.split("/")[0];
  ui.inputLanguage =
    input[id] ??
    (category === "csv"
      ? "csv"
      : category === "toml"
        ? "toml"
        : base.inputLanguage);
  const extensions = suffixes[ui.inputLanguage];
  if (extensions && base.allowFileUpload)
    ui.acceptedFileTypes = [
      ...new Set([...base.acceptedFileTypes, ...extensions]),
    ];

  if (id === "datetime/date-difference") ui.outputRenderer = "code";
  if (id === "markdown/to-html") ui.outputRenderer = "html";
  if (id === "csv/to-markdown" || id === "api/openapi-viewer")
    ui.outputRenderer = "markdown";
  if (
    [
      "image/image-to-base64",
      "image/image-to-data-url",
      "image/aspect-ratio-calculator",
    ].includes(id)
  )
    ui.outputRenderer = "code";
  if (
    id === "svg/svg-to-png" ||
    id === "svg/svg-to-jpg" ||
    id === "image/image-diff"
  )
    ui.outputRenderer = "image";
  if (category === "markdown" && output[id] === "plaintext")
    ui.outputRenderer = "code";
  const properties = schema.properties as Record<string, unknown> | undefined;
  const record =
    properties &&
    Object.keys(properties).length > 0 &&
    ![
      "output",
      "markdown",
      "html",
      "formatted",
      "toc",
      "original",
      "command",
    ].some((key) => key in properties);
  if (record && ui.outputRenderer === "markdown")
    ui.outputRenderer = "json-tree";
  const svg =
    (base.outputRenderer === "html" &&
      ((category === "diagram" && id !== "diagram/bulk-qr-generator") ||
        (category === "svg" && id !== "svg/svg-viewer") ||
        id === "image/placeholder-image" ||
        id === "html/favicon-generator")) ||
    [
      "svg/svg-optimizer",
      "svg/svg-formatter",
      "svg/svg-color-changer",
      "svg/svg-sprite-generator",
    ].includes(id);
  if (svg) ui.downloadFormat = "svg";
  if (id === "code/env-generator") ui.downloadFormat = "env";
  if (ui.outputRenderer === "code" && output[id]) {
    ui.outputLanguage = output[id];
    return ui;
  }

  if (ui.outputRenderer === "diagram") ui.outputLanguage = "mermaid";
  else if (svg) ui.outputLanguage = "xml";
  else if (ui.outputRenderer === "html") ui.outputLanguage = "html";
  else if (ui.outputRenderer === "markdown") ui.outputLanguage = "markdown";
  else if (
    (record && ui.outputRenderer === "code") ||
    ui.outputRenderer === "json-tree"
  )
    ui.outputLanguage = "json";
  else if (output[id]) ui.outputLanguage = output[id];
  return ui;
}

// Only these extra registry entries are known to wrap the actual example
// inside an "output" field. Never infer this from the contents of user JSON.
const wrappedExamples = new Set([
  "xml/minify",
  "css/formatter",
  "css/validator",
  "css/css-to-scss",
  "css/specificity",
  "css/gradient-generator",
  "css/box-shadow",
  "css/border-radius",
  "css/flexbox-generator",
  "css/grid-generator",
  "feeds/rss-parser",
  "feeds/atom-parser",
  "feeds/json-feed-parser",
  "feeds/opml-parser",
  "feeds/json-ld-editor",
  "feeds/microdata-extractor",
  "network/cidr-to-range",
  "network/integer-to-ip",
  "network/ip-info-parser",
  "network/ip-to-integer",
  "network/ipv6-compressor",
  "network/ipv6-expander",
  "network/range-to-cidr",
  "network/har-analyzer",
  "network/http-headers-reference",
  "network/http-header-parser",
  "network/mime-type-lookup",
]);

// Some registry examples include the engine's response envelope. Show the
// actual artifact, while keeping validation reports and user JSON untouched.
export function exampleResult(id: string, text: string): string {
  if (
    !wrappedExamples.has(id) &&
    !id.startsWith("csv/") &&
    !id.startsWith("markdown/") &&
    id !== "code/package-json-merger" &&
    id !== "network/ip-in-cidr-checker" &&
    id !== "network/curl-builder"
  )
    return text;
  if (!text.trimStart().startsWith("{")) return text;
  try {
    const envelope = JSON.parse(text) as Record<string, unknown>;
    if (
      id === "code/package-json-merger" &&
      typeof envelope.original === "string"
    )
      return envelope.original;
    const key =
      id === "markdown/formatter"
        ? "formatted"
        : id === "markdown/toc-generator"
          ? "toc"
          : id === "network/curl-builder"
            ? "command"
            : id.startsWith("markdown/")
              ? "markdown"
              : "output";
    const data = envelope[key];
    return typeof data === "string" ? data : text;
  } catch {
    return text;
  }
}
