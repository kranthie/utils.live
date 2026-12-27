import { bytesToBase64 } from "../../core/base64-bytes";
import { parseCurl, headerLine, type CurlRequest } from "./curl-request";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("cURL command to convert"),
});

const optionsSchema = z.object({
  target: z
    .enum([
      "fetch",
      "axios",
      "node-fetch",
      "got",
      "request",
      "http",
      "python-requests",
      "go",
      "rust",
      "php-curl",
    ])
    .default("fetch")
    .describe("Target language/library"),
});

const outputSchema = z.object({
  output: z.string().describe("Converted code"),
});

type Target = z.infer<typeof optionsSchema>["target"];
type Header = CurlRequest["headers"][number];

// Use literal bodies, even for JSON. Re-parsing in the target language can
// round identifiers, erase duplicate fields or turn JSON null into invalid code.
const quote = (s: string): string => JSON.stringify(s);

function credentials(auth: string): [string, string] {
  const pos = auth.indexOf(":");
  return [auth.slice(0, pos), auth.slice(pos + 1)];
}

function headersFor(c: CurlRequest, target: Target): Header[] {
  if (!c.auth || target === "axios" || target === "python-requests")
    return c.headers;
  const basic = bytesToBase64(new TextEncoder().encode(c.auth));
  return [...c.headers, ["Authorization", "Basic " + basic]];
}

// Only dictionary-based clients need to combine repeated fields.
function headerDictionary(
  headers: Header[],
  arrays: boolean
): Record<string, string | string[]> {
  const groups = new Map<string, { name: string; values: string[] }>();
  for (const [name, value] of headers) {
    const key = name.toLowerCase();
    const group = groups.get(key) ?? { name, values: [] };
    group.values.push(value);
    groups.set(key, group);
  }
  return Object.fromEntries(
    Array.from(groups, ([key, { name, values }]) => [
      name,
      arrays && values.length > 1
        ? values
        : values.join(key === "cookie" ? "; " : ", "),
    ])
  );
}

function jsHeaders(headers: Header[], target: Target): string {
  const dictionary = headerDictionary(headers, target !== "axios");
  const fetch = target === "fetch" || target === "node-fetch";
  const entries =
    fetch && Object.keys(dictionary).length < headers.length
      ? headers
      : dictionary;
  return JSON.stringify(entries, null, 4)
    .replace(/"__proto__":/g, '["__proto__"]:')
    .replace(/\n/g, "\n  ");
}

function javascript(c: CurlRequest, target: Target, headers: Header[]): string {
  const opts: string[] = [];
  const isFetch = target === "fetch" || target === "node-fetch";
  const method = c.method.toUpperCase();
  if (
    (isFetch && (method === "GET" || method === "HEAD")) ||
    (target === "got" && method === "HEAD")
  ) {
    if (c.data !== undefined)
      throw new Error(
        `${target} does not support a ${method} body. Change the method, remove the body or use -G for query parameters.`
      );
  }
  if (target === "axios" || target === "request")
    opts.push(`  url: ${quote(c.url)},`);
  if (!isFetch || c.method !== "GET")
    opts.push(`  method: ${quote(c.method)},`);
  if (headers.length) opts.push(`  headers: ${jsHeaders(headers, target)},`);
  if (target === "http") {
    const mod = new URL(c.url).protocol === "https:" ? "https" : "http";
    return [
      `const ${mod} = require('node:${mod}');`,
      "",
      `const req = ${mod}.request(${quote(c.url)}, {`,
      ...opts,
      "}, (res) => {",
      "  res.setEncoding('utf8');",
      "  res.on('data', chunk => process.stdout.write(chunk));",
      "});",
      `req.end(${c.data === undefined ? "" : quote(c.data)});`,
    ].join("\n");
  }
  if (c.data !== undefined) {
    opts.push(`  ${target === "axios" ? "data" : "body"}: ${quote(c.data)},`);
    if (target === "axios") opts.push("  transformRequest: [(data) => data],");
    if (target === "got" && method === "GET")
      opts.push("  allowGetBody: true,");
  }
  switch (target) {
    case "axios":
      if (c.auth) {
        const [user, pass] = credentials(c.auth);
        opts.push(
          `  auth: { username: ${quote(user)}, password: ${quote(pass)} },`
        );
      }
      return `import axios from 'axios';\n\nconst { data } = await axios({\n${opts.join("\n")}\n});`;
    case "got":
      return `import got from 'got';\n\nconst response = await got(${quote(c.url)}, {\n${opts.join("\n")}\n});\nconst data = response.body;`;
    case "request":
      return `const request = require('request');\n\nrequest({\n${opts.join("\n")}\n}, (error, response, body) => {\n  if (error) throw error;\n  console.log(body);\n});`;
    default: {
      const preamble =
        target === "node-fetch" ? "import fetch from 'node-fetch';\n\n" : "";
      const init = opts.length ? `, {\n${opts.join("\n")}\n}` : "";
      return `${preamble}const response = await fetch(${quote(c.url)}${init});\nconst data = await response.text();`;
    }
  }
}

function python(c: CurlRequest, headers: Header[]): string {
  const args = [];
  const standard = [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "HEAD",
    "OPTIONS",
  ].includes(c.method);
  if (!standard) args.push(quote(c.method));
  args.push(quote(c.url));
  if (headers.length)
    args.push("headers=" + JSON.stringify(headerDictionary(headers, false)));
  if (c.data !== undefined) args.push(`data=${quote(c.data)}.encode("utf-8")`);
  if (c.auth) args.push(`auth=(${credentials(c.auth).map(quote).join(", ")})`);
  if (!c.followRedirects) args.push("allow_redirects=False");
  return [
    "import requests",
    "",
    `response = requests.${standard ? c.method.toLowerCase() : "request"}(`,
    ...args.map((arg) => "    " + arg + ","),
    ")",
    "data = response.text",
  ].join("\n");
}

function go(c: CurlRequest, headers: Header[]): string {
  const body =
    c.data === undefined ? "nil" : `strings.NewReader(${quote(c.data)})`;
  return [
    "package main",
    "",
    "import (",
    '\t"fmt"',
    '\t"io"',
    '\t"net/http"',
    ...(c.data === undefined ? [] : ['\t"strings"']),
    ")",
    "",
    "func main() {",
    `\treq, err := http.NewRequest(${quote(c.method)}, ${quote(c.url)}, ${body})`,
    "\tif err != nil { panic(err) }",
    ...headers.map(([k, v]) => `\treq.Header.Add(${quote(k)}, ${quote(v)})`),
    "\tresp, err := http.DefaultClient.Do(req)",
    "\tif err != nil { panic(err) }",
    "\tdefer resp.Body.Close()",
    "\tdata, err := io.ReadAll(resp.Body)",
    "\tif err != nil { panic(err) }",
    "\tfmt.Println(string(data))",
    "}",
  ].join("\n");
}

function rust(c: CurlRequest, headers: Header[]): string {
  const str = (s: string): string =>
    '"' +
    s.replace(/[\\"\p{Cc}]/gu, (ch) =>
      ch === "\\" || ch === '"'
        ? "\\" + ch
        : "\\u{" + ch.charCodeAt(0).toString(16) + "}"
    ) +
    '"';
  return [
    "use reqwest::{Client, Method};",
    "",
    "#[tokio::main]",
    "async fn main() -> Result<(), Box<dyn std::error::Error>> {",
    "    let client = Client::new();",
    `    let method = Method::from_bytes(${str(c.method)}.as_bytes())?;`,
    `    let response = client.request(method, ${str(c.url)})`,
    ...headers.map(([k, v]) => `        .header(${str(k)}, ${str(v)})`),
    ...(c.data === undefined ? [] : [`        .body(${str(c.data)})`]),
    "        .send().await?;",
    '    println!("{}", response.text().await?);',
    "    Ok(())",
    "}",
  ].join("\n");
}

function php(c: CurlRequest, headers: Header[]): string {
  // A double-quoted PHP string would interpolate $variables from pasted data.
  const str = (s: string): string => "'" + s.replace(/[\\']/g, "\\$&") + "'";
  const lines = [
    "<?php",
    `$ch = curl_init(${str(c.url)});`,
    "curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);",
    `curl_setopt($ch, CURLOPT_CUSTOMREQUEST, ${str(c.method)});`,
  ];
  if (c.followRedirects)
    lines.push("curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);");
  if (c.compressed) lines.push("curl_setopt($ch, CURLOPT_ENCODING, '');");
  if (headers.length) {
    const list = headers.map((header) => str(headerLine(header))).join(", ");
    lines.push(`curl_setopt($ch, CURLOPT_HTTPHEADER, [${list}]);`);
  }
  if (c.data !== undefined)
    lines.push(`curl_setopt($ch, CURLOPT_POSTFIELDS, ${str(c.data)});`);
  lines.push(
    "$response = curl_exec($ch);",
    "curl_close($ch);",
    "echo $response;"
  );
  return lines.join("\n");
}

function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  const target = options?.target ?? "fetch";
  const parsed = parseCurl(input.input);
  const headers = headersFor(parsed, target);
  switch (target) {
    case "python-requests":
      return { output: python(parsed, headers) };
    case "go":
      return { output: go(parsed, headers) };
    case "rust":
      return { output: rust(parsed, headers) };
    case "php-curl":
      return { output: php(parsed, headers) };
    default:
      return { output: javascript(parsed, target, headers) };
  }
}

export const curlConverter = defineTool({
  meta: {
    id: "api/curl-converter",
    name: "cURL Converter",
    description:
      "Convert cURL commands to JavaScript, Python requests, Go, Rust or PHP. Preview and edit the URL, method, headers and body locally without sending a request.",
    category: "api",
    subgroup: "OpenAPI",
    tier: ToolTier.CLIENT,
    keywords: [
      "curl",
      "convert",
      "fetch",
      "axios",
      "http",
      "request",
      "api",
      "python",
      "go",
      "rust",
      "php",
    ],
    ui: { inputLanguage: "shell", outputLanguage: "javascript" },
    examples: [
      {
        title: "POST Request with JSON Body",
        description:
          "Convert a cURL POST request with JSON headers and body to JavaScript fetch",
        input:
          "curl -X POST 'https://api.example.com/users' -H 'Content-Type: application/json' -H 'Authorization: Bearer token123' -d '{\"name\":\"Alice\",\"email\":\"alice@example.com\"}'",
        output:
          'const response = await fetch("https://api.example.com/users", {\n  method: "POST",\n  headers: {\n      "Content-Type": "application/json",\n      "Authorization": "Bearer token123"\n  },\n  body: "{\\"name\\":\\"Alice\\",\\"email\\":\\"alice@example.com\\"}",\n});\nconst data = await response.text();',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
