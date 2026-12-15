"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { QRCodeDemo, MermaidDemo } from "./demo-visuals";

interface Demo {
  id: string;
  toolName: string;
  input: string;
  output: string | React.ReactElement;
  json?: boolean;
}

function getDemos(toolCount: number): Demo[] {
  const example = { name: "utils.live", tools: toolCount, free: true };
  return [
    {
      id: "json/formatter",
      toolName: "JSON Formatter",
      input: JSON.stringify(example),
      output: JSON.stringify(example, null, 2),
      json: true,
    },
    {
      id: "encoding/base64-encode",
      toolName: "Base64 Encode",
      input: "Hello, developer!",
      output: "SGVsbG8sIGRldmVsb3BlciE=",
    },
    {
      id: "diagram/qr-code-generator",
      toolName: "QR Code Generator",
      input: "https://utils.live",
      output: (
        <div
          role="img"
          aria-label="QR code for https://utils.live"
          className="rounded-md bg-white p-6"
        >
          <QRCodeDemo />
        </div>
      ),
    },
    {
      id: "diagram/mermaid-editor",
      toolName: "Mermaid Editor",
      input: "graph LR\n  A[Input] --> B[Process]\n  B --> C[Output]",
      output: <MermaidDemo />,
    },
    {
      id: "jwt/jwt-decoder",
      toolName: "JWT Decoder",
      input:
        "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkRldiJ9.ZR4N_S9vbHKRyasVBaMvRnhfygJwxuTcqadvXGQGrlc",
      output: `{
  "header": { "alg": "HS256" },
  "payload": { "sub": "1234567890", "name": "Dev" },
  "signature": "ZR4N_S9vbHKRyasVBaMvRnhfygJwxuTcqadvXGQGrlc"
}`,
      json: true,
    },
    {
      id: "crypto/sha256-hash",
      toolName: "SHA-256 Hash",
      input: "Hello, World!",
      output:
        "dffd6021bb2bd5b0af676290809ec3a53191dd81c7f70a4b28688a362182986f",
    },
    {
      id: "color/hex-to-rgb",
      toolName: "Hex to RGB",
      input: "#6366F1",
      output: "rgb(99, 102, 241)",
    },
    {
      id: "text/case-converter",
      toolName: "Case Converter",
      input: "getUserProfileData",
      output: `snake_case:    get_user_profile_data
kebab-case:    get-user-profile-data
Title Case:    Get User Profile Data
CONSTANT_CASE: GET_USER_PROFILE_DATA`,
    },
    {
      id: "regex/regex-tester",
      toolName: "Regex Tester",
      input: "/\\b[A-Z][a-z]+\\b/g\n\nHello World from Utils Live",
      output: `Matches: 4

"Hello" (index 0)
"World" (index 6)
"Utils" (index 17)
"Live"  (index 23)`,
    },
    {
      id: "datetime/unix-timestamp",
      toolName: "Unix Timestamp Converter",
      input: "1738972800",
      output: "2025-02-08T00:00:00.000Z\nSat, 08 Feb 2025 00:00:00 GMT",
    },
    {
      id: "encoding/url-encode",
      toolName: "URL Encode",
      input: "https://utils.live/tools?q=hello world&lang=en",
      output:
        "https%3A%2F%2Futils.live%2Ftools%3Fq%3Dhello%20world%26lang%3Den",
    },
    {
      id: "identifiers/uuid-v4-generator",
      toolName: "UUID v4 Generator",
      input: '{ "count": 1, "uppercase": false }',
      output: "550e8400-e29b-41d4-a716-446655440000",
    },
  ];
}

/** Color the fixed JSON examples without loading an editor or syntax library. */
function highlightJson(text: string): React.ReactNode {
  return text.split(/("[^"]*"|\b\d+\b|\btrue\b)/g).map((part, index, parts) => {
    if (index % 2 === 0) return part;
    const color = parts[index + 1]?.startsWith(":")
      ? "text-sky-800 dark:text-sky-300"
      : part.startsWith('"')
        ? "text-emerald-800 dark:text-emerald-300"
        : "text-violet-700 dark:text-violet-300";
    return (
      <span key={index} className={cn("inline-block max-w-full", color)}>
        {part}
      </span>
    );
  });
}

interface ToolDemoProps {
  toolCount: number;
  className?: string;
}

export function ToolDemo({
  toolCount,
  className,
}: ToolDemoProps): React.ReactElement {
  const t = useTranslations("home.toolDemo");
  const demos = getDemos(toolCount);
  const [selected, setSelected] = useState(demos[0]!.id);
  const demo = demos.find(({ id }) => id === selected)!;

  return (
    <section
      aria-labelledby="tool-demo-heading"
      className={cn("scroll-mt-16 py-10 sm:py-12", className)}
    >
      <div className="container max-w-5xl px-4 sm:px-6">
        <h2
          id="tool-demo-heading"
          className="text-center text-2xl font-bold tracking-tight sm:text-3xl"
        >
          {t("heading")}
        </h2>
        <p className="text-muted-foreground mt-2 mb-6 text-center">
          {t("subheading")}
        </p>
        <div className="bg-card rounded-xl border shadow-sm">
          <div className="bg-muted/40 flex flex-col gap-3 rounded-t-xl border-b p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <select
              aria-label={t("chooseExample")}
              className="bg-card focus-visible:ring-brand h-11 min-w-0 rounded-lg border px-3 font-medium focus-visible:ring-2"
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              {demos.map(({ id, toolName }) => (
                <option key={id} value={id}>
                  {toolName}
                </option>
              ))}
            </select>
            <Link
              href={`/tools/${demo.id}`}
              prefetch={false}
              className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-brand inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-center text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2"
            >
              {t("openTool", { tool: demo.toolName })}
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <figure className="m-0! min-w-0 p-4 sm:p-5">
              <figcaption className="text-muted-foreground mt-0! mb-2 text-sm font-medium">
                {t("inputLabel")}
              </figcaption>
              <pre className="font-mono text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
                {demo.json ? highlightJson(demo.input) : demo.input}
              </pre>
            </figure>
            <figure className="m-0! min-w-0 p-4 sm:min-h-44 sm:p-5">
              <figcaption className="text-muted-foreground mt-0! mb-2 text-sm font-medium">
                {t("outputLabel")}
              </figcaption>
              {typeof demo.output === "string" ? (
                <pre className="font-mono text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
                  {demo.json ? highlightJson(demo.output) : demo.output}
                </pre>
              ) : (
                <div className="flex min-h-24 items-center justify-center">
                  {demo.output}
                </div>
              )}
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
