import { parse } from "acorn";
import { parseCurl, toCurl } from "../../../src/tools/api/curl-request";
import { describe, it, expect } from "vitest";
import { curlConverter } from "../../../src/tools/api/curl-converter";
import { executeTool } from "../../../src/core/executor";

describe("curlConverter", () => {
  it("should have correct metadata", () => {
    expect(curlConverter.meta.id).toBe("api/curl-converter");
    expect(curlConverter.meta.category).toBe("api");
  });

  it("should convert simple GET to fetch", async () => {
    const result = await executeTool(
      curlConverter,
      { input: "curl https://api.example.com/users" },
      { target: "fetch" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("fetch");
      expect(output).toContain("https://api.example.com/users");
    }
  });

  it("should convert POST with data to fetch", async () => {
    const result = await executeTool(
      curlConverter,
      {
        input: `curl -X POST -H 'Content-Type: application/json' -d '{"name":"test"}' https://api.example.com/users`,
      },
      { target: "fetch" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("POST");
      expect(output).toContain("body");
    }
  });

  it("should convert to axios", async () => {
    const result = await executeTool(
      curlConverter,
      { input: "curl https://api.example.com/users" },
      { target: "axios" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("axios");
    }
  });

  it("should convert to python-requests", async () => {
    const result = await executeTool(
      curlConverter,
      { input: "curl https://api.example.com/users" },
      { target: "python-requests" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("import requests");
      expect(output).toContain("requests.get");
    }
  });

  it("should convert to go", async () => {
    const result = await executeTool(
      curlConverter,
      { input: "curl https://api.example.com/users" },
      { target: "go" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("package main");
      expect(output).toContain("http.NewRequest");
    }
  });

  it("should handle -u auth flag", async () => {
    const result = await executeTool(
      curlConverter,
      { input: "curl -u user:pass https://api.example.com/users" },
      { target: "axios" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("auth");
      expect(output).toContain("user");
    }
  });

  it("should auto-set method to POST when data provided", async () => {
    const result = await executeTool(
      curlConverter,
      { input: `curl -d '{"x":1}' https://api.example.com/data` },
      { target: "fetch" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("POST");
    }
  });

  it("should convert to rust", async () => {
    const result = await executeTool(
      curlConverter,
      { input: "curl https://api.example.com/users" },
      { target: "rust" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("reqwest");
    }
  });

  it("should convert to php-curl", async () => {
    const result = await executeTool(
      curlConverter,
      { input: "curl https://api.example.com/users" },
      { target: "php-curl" }
    );
    expect(result.success).toBe(true);
    if (result.success) {
      const output = (result.data as { output: string }).output;
      expect(output).toContain("curl_init");
    }
  });

  it("should fail on non-curl input", async () => {
    const result = await executeTool(curlConverter, {
      input: "wget https://example.com",
    });
    expect(result.success).toBe(false);
  });

  it("should fail on empty input", async () => {
    const result = await executeTool(curlConverter, { input: "" });
    expect(result.success).toBe(false);
  });
});

async function convert(input: string, target = "fetch"): Promise<string> {
  const result = await executeTool<{ output: string }>(
    curlConverter,
    { input },
    { target }
  );
  if (!result.success) throw new Error(result.error.message);
  return result.data.output;
}

describe("parsed requests", () => {
  it("handles shell quoting, grouped flags, continued lines and repeated values", () => {
    const command = [
      'curl -sSLXPUT --url "https://api.example.test" \\',
      "\t-H'X-ID: one' -H \"X-ID: two:three\" \\",
      String.raw`-d 'one=\q' --data-raw 'two=can'\''t' --data-urlencode 'q=a & ?'`,
    ].join("\r\n");
    expect(parseCurl(command)).toEqual({
      url: "https://api.example.test",
      method: "PUT",
      followRedirects: true,
      headers: [
        ["X-ID", "one"],
        ["X-ID", "two:three"],
        ["Content-Type", "application/x-www-form-urlencoded"],
      ],
      data: "one=\\q&two=can't&q=a+%26+%3F",
    });
  });

  it("round trips literal form inputs, duplicates, auth and empty bodies", () => {
    const base = parseCurl(
      "curl -u 'name:a:b' https://example.test --compressed -L -H 'X: foo' -H 'X: bar' -d ''"
    );
    expect(base.data).toBe("");
    for (const data of [
      "",
      "@literal",
      "before\nafter\\end",
      "quotes ' and \" $foo",
      "東京",
    ]) {
      const request = { ...base, data };
      expect(parseCurl(toCurl(request))).toEqual(request);
    }
  });

  it("keeps query fields, explicit methods and fragments distinct", () => {
    const parsed = parseCurl(
      "curl -G -XDELETE -d id=3 --data-urlencode 'q=a b' 'https://example.test?item=1#top'"
    );
    expect(parsed).toEqual({
      url: "https://example.test?item=1&id=3&q=a+b#top",
      method: "DELETE",
      headers: [],
    });
    expect(parseCurl("curl -X GET -d x https://example.test").method).toBe(
      "GET"
    );
    expect(parseCurl("curl -d x -X GET https://example.test").method).toBe(
      "GET"
    );
  });

  it("fills in JSON headers once and leaves an explicit authorization header alone", () => {
    const parsed = parseCurl(
      "curl https://example.test --json '{' --json '}' -H 'accept: text/plain' -u name:pass -H 'Authorization: Bearer abc'"
    );
    expect(parsed.headers).toEqual([
      ["accept", "text/plain"],
      ["Authorization", "Bearer abc"],
      ["Content-Type", "application/json"],
    ]);
    expect(parsed.auth).toBeUndefined();
    expect(parsed.data).toBe("{}");
  });

  it.each([
    ["curlfoo https://example.test", "valid cURL"],
    ["curl https://example.test -d 'unterminated", "Unclosed quote"],
    ["curl https://example.test -H", "Missing value"],
    ["curl https://example.test --data-binary @file", "File references"],
    ["curl https://example.test --unknown yes", "Unsupported cURL option"],
    [
      'curl https://example.test --data "$VARIABLE"',
      "Replace shell expressions",
    ],
    ["curl https://example.test https://second.test", "one URL"],
    ["curl https://example.test -H 'Name: a\nFake: b'", "each header"],
    ["curl file:///local", "HTTP or HTTPS"],
    [
      "curl https://username:password@example.test",
      "credentials out of the URL",
    ],
    ["curl https://example.test --data-binary '\0'", "NUL byte"],
    ["curl https://example.test -XGET -d abc", "does not support a GET body"],
  ])("gives an actionable error for %s", async (command, message) => {
    await expect(convert(command)).rejects.toThrow(message);
  });
});

describe("generated code", () => {
  const data = String.raw`{"id":9007199254740993,"active":true,"value":null,"text":"a\\b $name"}`;
  const input = `curl 'https://example.test?name="quoted"' -H 'X-Tag: "one"' -H 'X-Tag: two' -u 'user:pa:ss' --json '${data}'`;

  it("uses an explicit empty body and respects UTF-8 Basic auth", async () => {
    const snippet = await convert(
      "curl https://example.test -u 'name:é' -d ''"
    );
    expect(snippet).toContain('body: ""');
    expect(snippet).toContain(
      "Basic " + Buffer.from("name:é").toString("base64")
    );
  });

  it("keeps the public example in sync", async () => {
    const example = curlConverter.meta.examples![0]!;
    expect(await convert(example.input as string)).toBe(example.output);
  });

  it.each(["fetch", "node-fetch", "http", "request", "got", "axios"])(
    "writes valid %s JavaScript without silently dropping credentials, header values or digits",
    async (target) => {
      const output = await convert(input, target);
      parse(output, { ecmaVersion: "latest", sourceType: "module" });
      expect(output).toContain(JSON.stringify(data));
      expect(output).toContain('\\"one\\"');
      expect(output).toContain("two");
      expect(output).toContain(
        target === "axios" ? "pa:ss" : "Basic " + btoa("user:pa:ss")
      );
    }
  );

  it("uses string bodies for JSON and repeated headers in Python", async () => {
    const output = await convert(input, "python-requests");
    expect(output).toContain(`data=${JSON.stringify(data)}.encode("utf-8")`);
    expect(output).toContain(JSON.stringify('"one", two'));
    expect(output).toContain('auth=("user", "pa:ss")');
  });

  it("escapes string literals and emits both occurrences in Go, Rust and PHP", async () => {
    const go = await convert(input, "go");
    expect(go).toContain(`strings.NewReader(${JSON.stringify(data)})`);
    expect(go.match(/Header\.Add\("X-Tag"/g)).toHaveLength(2);
    const rust = await convert(input, "rust");
    expect(rust).toContain(`.body(${JSON.stringify(data)})`);
    expect(rust.match(/\.header\("X-Tag"/g)).toHaveLength(2);
    const php = await convert(input, "php-curl");
    expect(php).toContain(
      "CURLOPT_POSTFIELDS, '" + data.replaceAll("\\", "\\\\") + "'"
    );
    expect(php.match(/'X-Tag:/g)).toHaveLength(2);
  });
});
