/** One HTTP request, in memory only. No shell, file or network access. */
export interface CurlRequest {
  method: string;
  url: string;
  headers: [string, string][];
  data?: string;
  auth?: string;
  compressed?: boolean;
  followRedirects?: boolean;
  insecure?: boolean;
}

// POSIX-style literal arguments. Preserve backslashes inside single quotes,
// empty quoted arguments and adjacent fragments such as 'can'\''t'.
function tokenize(command: string): string[] {
  const tokens: string[] = [];
  let quote = "";
  let current = "";
  let started = false;
  for (let i = 0; i < command.length; i++) {
    const ch = command[i]!;
    if (ch === "\\" && quote !== "'") {
      const next = command[++i];
      if (next === undefined) throw new Error("Incomplete cURL escape");
      if (next === "\n") continue;
      if (next === "\r" && command[i + 1] === "\n") {
        i++;
        continue;
      }
      if (quote && !'\\"$`'.includes(next)) current += "\\";
      current += next;
      started = true;
    } else if (ch === quote) {
      quote = "";
    } else if (!quote && (ch === "'" || ch === '"')) {
      quote = ch;
      started = true;
    } else if (!quote && /\s/.test(ch)) {
      if (started) tokens.push(current);
      current = "";
      started = false;
    } else {
      if (
        quote !== "'" &&
        (ch === "`" || (ch === "$" && /[\w{(']/.test(command[i + 1] ?? "")))
      ) {
        throw new Error(
          "Replace shell expressions with literal values before converting."
        );
      }
      if (!quote && "|;&<>".includes(ch)) {
        throw new Error("Quote the URL and paste only one cURL command.");
      }
      current += ch;
      started = true;
    }
  }
  if (quote) throw new Error("Unclosed quote in cURL command");
  if (started) tokens.push(current);
  return tokens;
}

const tokenPattern = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

export function parseHeader(header: string): [string, string] {
  const colon = header.indexOf(":");
  const empty = colon === -1 && header.endsWith(";");
  const name = header.slice(0, colon).trim();
  const value = empty ? "" : header.slice(colon + 1).trim();
  if (
    (!empty && colon < 1) ||
    !tokenPattern.test(name) ||
    /[\r\n\0]/.test(header)
  ) {
    throw new Error("Enter each header on its own line as Name: value.");
  }
  if (!empty && !value) {
    throw new Error(
      "Header suppression is unsupported. Use Name; for an empty header."
    );
  }
  return [name, value];
}

export function headerLine([name, value]: [string, string]): string {
  return value ? `${name}: ${value}` : `${name};`;
}

function inlineOnly(value: string): void {
  if (value.startsWith("@"))
    throw new Error(
      "File references are unsupported. Paste the contents with --data-raw instead."
    );
}

function encodedField(value: string): string {
  const equals = value.indexOf("=");
  if (equals < 0 && value.includes("@"))
    throw new Error("File references are unsupported in --data-urlencode.");
  const key = equals > 0 ? value.slice(0, equals + 1) : "";
  const encoded = encodeURIComponent(value.slice(equals + 1))
    .replace(
      /[!'()*]/g,
      (ch) => "%" + ch.charCodeAt(0).toString(16).toUpperCase()
    )
    .replace(/%20/g, "+");
  return key + encoded;
}

export function parseCurl(command: string): CurlRequest {
  if (command.includes("\0"))
    throw new Error("A cURL command cannot contain a NUL byte.");
  const tokens = tokenize(command);
  if (tokens[0]?.toLowerCase() !== "curl") {
    throw new Error("Input must be a valid cURL command starting with 'curl'");
  }
  const request: CurlRequest = { method: "", url: "", headers: [] };
  let asQuery = false;
  let json = false;
  const body: string[] = [];
  const cookies: string[] = [];

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i]!;
    let option = token;
    let attached: string | undefined;
    if (/^--[^=]+=/.test(token)) {
      const eq = token.indexOf("=");
      option = token.slice(0, eq);
      attached = token.slice(eq + 1);
    } else if (/^-[^-].+/.test(token)) {
      // Short flags can be grouped. The first option taking an argument
      // consumes the rest of the word (e.g. -sSXPOST).
      let pos = 1;
      while (pos < token.length - 1 && "sSvfiILkGg".includes(token[pos]!)) {
        flag("-" + token[pos++]!);
      }
      option = "-" + token[pos]!;
      if (pos + 1 < token.length) attached = token.slice(pos + 1);
    }
    const argument = (): string => {
      const value = attached ?? tokens[++i];
      if (value === undefined) throw new Error(`Missing value for ${option}`);
      return value;
    };
    if (option === "-X" || option === "--request") {
      request.method = argument();
      if (!tokenPattern.test(request.method))
        throw new Error("Invalid HTTP method");
    } else if (option === "-H" || option === "--header") {
      request.headers.push(parseHeader(argument()));
    } else if (option === "-A" || option === "--user-agent") {
      request.headers.push(parseHeader("User-Agent: " + argument()));
    } else if (option === "-e" || option === "--referer") {
      request.headers.push(parseHeader("Referer: " + argument()));
    } else if (option === "-b" || option === "--cookie") {
      const cookie = argument();
      if (!cookie.includes("="))
        throw new Error("Use inline cookies instead of a cookie file.");
      cookies.push(cookie);
    } else if (
      [
        "-d",
        "--data",
        "--data-raw",
        "--data-ascii",
        "--data-binary",
        "--data-urlencode",
        "--json",
      ].includes(option)
    ) {
      const data = argument();
      if (option !== "--data-raw") inlineOnly(data);
      json ||= option === "--json";
      if (body.length && option !== "--json") body.push("&");
      body.push(option === "--data-urlencode" ? encodedField(data) : data);
    } else if (option === "-u" || option === "--user") {
      request.auth = argument();
      if (!request.auth.includes(":"))
        throw new Error("Provide credentials as username:password.");
    } else if (option === "--url" || !token.startsWith("-")) {
      if (request.url) throw new Error("Convert only one URL at a time.");
      request.url = option === "--url" ? argument() : token;
    } else {
      if (attached !== undefined)
        throw new Error("Unsupported cURL flag or argument.");
      flag(option);
    }
  }

  function flag(option: string): void {
    switch (option) {
      case "-G":
      case "--get":
        asQuery = true;
        break;
      case "-I":
      case "--head":
        request.method = "HEAD";
        break;
      case "--compressed":
        request.compressed = true;
        break;
      case "-k":
      case "--insecure":
        request.insecure = true;
        break;
      case "-L":
      case "--location":
        request.followRedirects = true;
        break;
      case "-s":
      case "--silent":
      case "-S":
      case "--show-error":
      case "-v":
      case "--verbose":
      case "-i":
      case "--include":
      case "-f":
      case "--fail":
      case "-g":
      case "--globoff":
        break; // Terminal output / URL globbing flags.
      default:
        throw new Error(`Unsupported cURL option: ${option}`);
    }
  }

  if (!request.url) throw new Error("No URL found in cURL command");
  if (
    !/^https?:\/\//i.test(request.url) ||
    /[\s\0]/.test(request.url) ||
    !URL.canParse(request.url)
  ) {
    throw new Error("Enter a valid HTTP or HTTPS URL.");
  }
  const endpoint = new URL(request.url);
  if (endpoint.username || endpoint.password) {
    throw new Error(
      "Move credentials out of the URL and use -u 'username:password'."
    );
  }
  if (cookies.length)
    request.headers.push(parseHeader("Cookie: " + cookies.join("; ")));
  const hasHeader = (name: string): boolean =>
    request.headers.some(([k]) => k.toLowerCase() === name);
  if (hasHeader("authorization")) delete request.auth;
  if (body.length) {
    const data = body.join("");
    if (asQuery) {
      const hash = request.url.indexOf("#");
      const url = hash < 0 ? request.url : request.url.slice(0, hash);
      request.url =
        url +
        (url.includes("?") ? "&" : "?") +
        data +
        request.url.slice(url.length);
    } else {
      request.data = data;
      if (!hasHeader("content-type"))
        request.headers.push([
          "Content-Type",
          json ? "application/json" : "application/x-www-form-urlencoded",
        ]);
    }
    if (json && !hasHeader("accept"))
      request.headers.push(["Accept", "application/json"]);
  }
  request.method ||= request.data === undefined ? "GET" : "POST";
  return request;
}

/** Serialize a normalized request as literal shell arguments, including @ bodies. */
export function toCurl(request: CurlRequest): string {
  const literal = (value: string): string =>
    "'" + value.replaceAll("'", "'\\''") + "'";
  const parts = [
    "curl -X " + literal(request.method) + " " + literal(request.url),
  ];
  // Brackets in a literal URL must not turn into cURL transfer ranges.
  if (/[{}[\]]/.test(request.url)) parts.push("--globoff");
  if (request.compressed) parts.push("--compressed");
  if (request.followRedirects) parts.push("--location");
  if (request.insecure) parts.push("--insecure");
  if (request.auth) parts.push("-u " + literal(request.auth));
  for (const header of request.headers)
    parts.push("-H " + literal(headerLine(header)));
  if (request.data !== undefined)
    parts.push("--data-raw " + literal(request.data));
  return parts.join(" \\\n  ");
}
