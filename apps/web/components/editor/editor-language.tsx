const labels: Record<string, string> = {
  javascript: "JS",
  typescript: "TS",
  plaintext: "",
  markdown: "Markdown",
  json: "JSON",
  html: "HTML",
  css: "CSS",
  sql: "SQL",
  xml: "XML",
  yaml: "YAML",
  bash: "Shell",
  shell: "Shell",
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
