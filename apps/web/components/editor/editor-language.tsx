const labels: Record<string, string> = {
  javascript: "JS",
  typescript: "TS",
  plaintext: "",
  markdown: "Markdown",
  json: "JSON",
  html: "HTML",
  css: "CSS",
  scss: "SCSS",
  less: "Less",
  sql: "SQL",
  xml: "XML",
  yaml: "YAML",
  bash: "Shell",
  shell: "Shell",
  csv: "CSV",
  tsv: "TSV",
  jsonc: "JSONC",
  ndjson: "NDJSON",
  diff: "Patch",
  ini: "INI",
  toml: "TOML",
  java: "Java",
  csharp: "C#",
  go: "Go",
  mermaid: "Mermaid",
  dockerfile: "Dockerfile",
  protobuf: "Protobuf",
  graphql: "GraphQL",
  python: "Python",
  rust: "Rust",
  php: "PHP",
  "json-tree": "JSON",
  "color-palette": "",
  color: "",
  image: "",
  diagram: "Mermaid",
  jsonTree: "JSON",
  json_tree: "JSON",
};

export function EditorLanguage({
  language,
}: {
  language: string;
}): React.ReactElement | null {
  const label = labels[language] ?? language;
  if (!label) return null;
  return (
    <span className="editor-language" aria-hidden="true">
      {label}
    </span>
  );
}
