import { sourceLanguage } from "./source-language";
import { scanSql } from "../sql/sql-tokens";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Code to highlight"),
});

const outputSchema = z.object({
  output: z.string().describe("HTML with syntax highlighting"),
});

const optionsSchema = z.object({
  language: z
    .enum([
      "javascript",
      "typescript",
      "html",
      "css",
      "json",
      "python",
      "sql",
      "auto",
    ])
    .default("auto")
    .describe("Language for highlighting"),
  theme: z.enum(["dark", "light"]).default("dark").describe("Color theme"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function span(kind: string, text: string): string {
  return kind
    ? '<span class="' + kind + '">' + escapeHtml(text) + "</span>"
    : escapeHtml(text);
}

/** Escape input once, before wrapping tokens. Never scan the generated markup. */
function highlight(code: string, language: Options["language"]): string {
  if (language === "sql") {
    const sql =
      /^(?:select|from|where|with|create|distinct|insert|into|delete|update|set|table|as|values|group|order|by|having|asc|desc|join|left|inner|outer|right|on|case|when|then|else|end|and|or|not|is|null|true|false|limit|offset|union|all)$/i;
    return scanSql(code)
      .map((t) =>
        span(
          t.kind === "line" || t.kind === "block"
            ? "cmt"
            : t.kind === "string" || t.kind === "quoted"
              ? "str"
              : sql.test(t.text)
                ? "kw"
                : /^\d/.test(t.text)
                  ? "num"
                  : "",
          t.text
        )
      )
      .join("");
  }
  const python = language === "python";
  const pattern =
    language === "html"
      ? /<!--[\s\S]*?-->|<\/?[\w:-]+|[\w:-]+(?=\s*=)|"[^"]*"|'[^']*'/g
      : language === "css"
        ? /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[.#]?[\w-]+(?=\s*[:{])|#[\da-f]+\b|\d+\.?\d*/gi
        : python
          ? /#[^\r\n]*|"""[\s\S]*?"""|\x27{3}[\s\S]*?\x27{3}|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\d+\.?\d*|[\w$]+/g
          : /\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\[\s\S]|[^\x60\\])*\x60|\d+\.?\d*|[\w$]+/g;
  const keyword = python
    ? /^(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)$/
    : /^(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|class|extends|new|this|throw|try|catch|finally|import|export|from|default|async|await|yield|typeof|instanceof|void|delete|in|of|null|true|false|interface|type|implements|as|enum)$/;
  const pieces: string[] = [];
  let offset = 0;
  for (const match of code.matchAll(pattern)) {
    const word = match[0];
    pieces.push(escapeHtml(code.slice(offset, match.index)));
    offset = match.index + word.length;
    let kind = "";
    if (/^(?:<!--|\/\/|\/\*)/.test(word) || (python && word.startsWith("#")))
      kind = "cmt";
    else if (/^["'\x60]/.test(word)) kind = "str";
    else if (language === "html") kind = word.startsWith("<") ? "tag" : "attr";
    else if (/^\d/.test(word)) kind = "num";
    else if (language === "css")
      kind = /^\s*:/.test(code.slice(offset))
        ? "prop"
        : word.startsWith("#")
          ? "val"
          : "sel";
    else if (keyword.test(word)) kind = "kw";
    pieces.push(span(kind, word));
  }
  pieces.push(escapeHtml(code.slice(offset)));
  return pieces.join("");
}

function execute(input: Input, options?: Options): Output {
  if (!input.input.trim()) throw new Error("Input cannot be empty");

  const lang = options?.language ?? "auto";
  const theme = options?.theme ?? "dark";

  const highlighted = highlight(
    input.input,
    lang === "auto" ? sourceLanguage(input.input) : lang
  );
  const bgColor = theme === "dark" ? "#1e1e1e" : "#ffffff";
  const textColor = theme === "dark" ? "#d4d4d4" : "#333333";
  const kwColor = theme === "dark" ? "#569cd6" : "#0000ff";
  const strColor = theme === "dark" ? "#ce9178" : "#a31515";
  const numColor = theme === "dark" ? "#b5cea8" : "#098658";
  const cmtColor = theme === "dark" ? "#6a9955" : "#008000";
  const tagColor = theme === "dark" ? "#569cd6" : "#800000";
  const attrColor = theme === "dark" ? "#9cdcfe" : "#ff0000";

  const output = `<pre style="background:${bgColor};color:${textColor};padding:16px;border-radius:8px;overflow-x:auto;font-family:'Fira Code',monospace;font-size:14px;line-height:1.5;"><style>.kw{color:${kwColor}}.str{color:${strColor}}.num{color:${numColor}}.cmt{color:${cmtColor};font-style:italic}.tag{color:${tagColor}}.attr{color:${attrColor}}.sel{color:${kwColor}}.prop{color:${attrColor}}.val{color:${strColor}}</style><code>${highlighted}</code></pre>`;

  return { output };
}

export const syntaxHighlighter = defineTool({
  meta: {
    id: "code/syntax-highlighter",
    name: "Syntax Highlighter",
    description:
      "Free online syntax highlighter — convert JavaScript, TypeScript, HTML, CSS, Python, and SQL code to syntax-highlighted HTML with dark or light themes instantly in your browser. No data is stored.",
    category: "code",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    keywords: ["syntax", "highlight", "color", "code", "html"],
    examples: [
      {
        title: "Highlight JavaScript",
        description: "Convert JavaScript code to syntax-highlighted HTML",
        input: "const name = 'World';\nconsole.log(`Hello ${name}`);",
        output:
          '<pre style="background:#1e1e1e;color:#d4d4d4;padding:16px;border-radius:8px;overflow-x:auto;font-family:\'Fira Code\',monospace;font-size:14px;line-height:1.5;"><style>.kw{color:#569cd6}.str{color:#ce9178}.num{color:#b5cea8}.cmt{color:#6a9955;font-style:italic}.tag{color:#569cd6}.attr{color:#9cdcfe}.sel{color:#569cd6}.prop{color:#9cdcfe}.val{color:#ce9178}</style><code><span class="kw">const</span> name = <span class="str">\'World\'</span>;\nconsole.log(<span class="str">`Hello ${name}`</span>);</code></pre>',
      },
    ],
    ui: { outputRenderer: "html" },
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
