// Only example literals from the registry use this lazy chunk. User input
// belongs to the live editor. Guide fences are already highlighted at build.
import hljs from "highlight.js/lib/core";
import diff from "highlight.js/lib/languages/diff";
import bash from "highlight.js/lib/languages/bash";
import csharp from "highlight.js/lib/languages/csharp";
import protobuf from "highlight.js/lib/languages/protobuf";
import less from "highlight.js/lib/languages/less";
import scss from "highlight.js/lib/languages/scss";
import css from "highlight.js/lib/languages/css";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import go from "highlight.js/lib/languages/go";
import graphql from "highlight.js/lib/languages/graphql";
import ini from "highlight.js/lib/languages/ini";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import php from "highlight.js/lib/languages/php";
import python from "highlight.js/lib/languages/python";
import rust from "highlight.js/lib/languages/rust";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";

const grammars = {
  bash,
  diff,
  csharp,
  protobuf,
  css,
  scss,
  less,
  dockerfile,
  go,
  graphql,
  ini,
  java,
  javascript,
  json,
  markdown,
  php,
  python,
  rust,
  sql,
  typescript,
  xml,
  yaml,
};
for (const [name, grammar] of Object.entries(grammars))
  hljs.registerLanguage(name, grammar);
hljs.registerAliases(["toml"], { languageName: "ini" });
hljs.registerAliases(["jsonc", "ndjson"], { languageName: "json" });
hljs.registerAliases(["shell", "sh"], { languageName: "bash" });

export function highlightSnippet(
  value: string,
  language: string
): string | null {
  if (!hljs.getLanguage(language)) return null;
  // highlight.js escapes characters in source text before adding token spans.
  return hljs.highlight(value, { language, ignoreIllegals: true }).value;
}
