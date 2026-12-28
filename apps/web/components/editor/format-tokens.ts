import type * as Monaco from "monaco-editor";

type Grammar = Monaco.languages.IMonarchLanguage;

// Highlighting is deliberately independent of execution. No token text is
// interpreted as HTML or sent to a language server. Quoted CSV fields can
// span lines, and a JSON Lines document isn't one malformed JSON object.
function delimited(tsv: boolean): Grammar {
  return {
    tokenizer: {
      root: [
        [/"/, { token: "string.quote", next: "@quoted" }],
        [tsv ? /\t/ : /[,;|]/, "keyword"],
        [
          tsv ? /[+-]?\d+(?:\.\d+)?(?=\t|$)/ : /[+-]?\d+(?:\.\d+)?(?=[,;|]|$)/,
          "number",
        ],
        [tsv ? /[^\t"]+/ : /[^,;|"]+/, "identifier"],
      ],
      quoted: [
        [/""/, "string.escape"],
        [/"/, { token: "string.quote", next: "@pop" }],
        [/[^"]+/, "string"],
      ],
    },
  };
}

const jsonLines: Grammar = {
  tokenizer: {
    root: [
      [/"(?:[^"\\]|\\.)*"(?=\s*:)/, "string.key.json"],
      [/"(?:[^"\\]|\\.)*"/, "string.value.json"],
      [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number.json"],
      [/\b(?:true|false|null)\b/, "keyword.json"],
      [/[{}[\],:]/, "delimiter"],
    ],
  },
};

const jsonWithComments: Grammar = {
  tokenizer: {
    root: [
      [/\/\/.*$/, "comment"],
      [/\/\*/, "comment", "@block"],
      ...jsonLines.tokenizer.root!,
    ],
    block: [
      [/\*\//, "comment", "@pop"],
      [/[^*]+/, "comment"],
      [/\*/, "comment"],
    ],
  },
};

const toml: Grammar = {
  tokenizer: {
    root: [
      [/#.*$/, "comment"],
      [/^\s*\[\[?[^\]]+\]\]?/, "keyword"],
      [/[\w.-]+(?=\s*=)/, "attribute.name"],
      [/"""/, "string", "@multiline"],
      [/"(?:[^"\\]|\\.)*"|'[^']*'/, "string"],
      [/\b(?:true|false|inf|nan)\b/, "keyword"],
      [/[+-]?\d[\d_]*(?:\.[\d_]+)?/, "number"],
      [/[=,[\]{}]/, "delimiter"],
    ],
    multiline: [
      [/"""/, "string", "@pop"],
      [/[^"]+|"/, "string"],
    ],
  },
};

const diff: Grammar = {
  tokenizer: {
    root: [
      [/^(?:--- |\+\+\+ |diff --git |@@).*$/, "keyword"],
      [/^\+.*$/, "string"],
      [/^-.*$/, "invalid"],
      [/^\\ No newline.*$/, "comment"],
    ],
  },
};

const mermaid: Grammar = {
  tokenizer: {
    root: [
      [/%%.*$/, "comment"],
      [
        /\b(?:graph|flowchart|stateDiagram|erDiagram|classDiagram|sequenceDiagram|gantt|mindmap|journey|pie|participant|actor|subgraph|end|Note|title|section|direction|style|classDef|TD|LR|RL|BT|TB)\b/,
        "keyword",
      ],
      [/[-.=>|]+/, "type"],
      [/"[^"]*"|\[[^\]]*\]/, "string"],
      [/\d+/, "number"],
      [/[A-Za-z_]\w*/, "identifier"],
    ],
  },
};

export function registerFormats(monaco: typeof Monaco): void {
  const builtIn = new Set(
    monaco.languages.getLanguages().map((lang) => lang.id)
  );
  const grammars = {
    csv: delimited(false),
    tsv: delimited(true),
    ndjson: jsonLines,
    jsonc: jsonWithComments,
    toml,
    mermaid,
    diff,
  };
  for (const [id, rules] of Object.entries(grammars)) {
    if (builtIn.has(id)) continue;
    monaco.languages.register({ id });
    monaco.languages.setMonarchTokensProvider(id, rules);
  }
}
