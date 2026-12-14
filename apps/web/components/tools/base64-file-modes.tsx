"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { base64ToBytes, bytesToBase64 } from "@utils-live/tools/base64";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Source = { name: string; value: Uint8Array<ArrayBuffer> | string };
type ReadStatus = "reading" | "tooLarge" | "readError" | null;

const previewChars = 1024;

function FilePanel({
  encode,
  maxFileSize,
  defaultUrlSafe,
}: {
  encode: boolean;
  maxFileSize: number;
  defaultUrlSafe: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.base64File");
  const tf = useTranslations("tools.charsetFile");
  const [source, setSource] = useState<Source | null>(null);
  const [status, setStatus] = useState<ReadStatus>(null);
  const [urlSafe, setUrlSafe] = useState(defaultUrlSafe);
  const [filename, setFilename] = useState("decoded.bin");
  const revision = useRef(0);
  // Allow folded Base64 while bounding the input allocation independently of the output.
  const inputLimit = encode ? maxFileSize : Math.ceil(maxFileSize / 3) * 4 * 2;

  async function open(file?: File): Promise<void> {
    if (!file) return;
    const current = ++revision.current;
    setSource(null);
    if (file.size > inputLimit) {
      setStatus("tooLarge");
      return;
    }
    setStatus("reading");
    try {
      const value = encode
        ? new Uint8Array(await file.arrayBuffer())
        : await file.text();
      if (current !== revision.current) return;
      setSource({ name: file.name, value });
      if (!encode) {
        const restored = file.name.replace(/\.(?:b64|base64)$/i, "");
        setFilename(
          restored && restored !== file.name ? restored : "decoded.bin"
        );
      }
      setStatus(null);
    } catch {
      if (current === revision.current) setStatus("readError");
    }
  }

  function edit(value: string): void {
    revision.current++;
    setStatus(value.length > inputLimit ? "tooLarge" : null);
    setSource(value && value.length <= inputLimit ? { name: "", value } : null);
  }

  const result = useMemo(() => {
    if (!source) return null;
    try {
      const bytes =
        typeof source.value === "string"
          ? base64ToBytes(source.value, urlSafe)
          : source.value;
      if (bytes.length > maxFileSize) return { error: "tooLarge" } as const;
      const hex = Array.from(bytes.subarray(0, 24), (byte) =>
        byte.toString(16).padStart(2, "0")
      ).join(" ");
      return {
        size: bytes.length,
        hex,
        content: encode
          ? bytesToBase64(bytes, urlSafe)
          : new Blob([bytes], { type: "application/octet-stream" }),
      };
    } catch {
      return { error: "invalid" } as const;
    }
  }, [source, urlSafe, encode, maxFileSize]);

  return (
    <div className="space-y-4">
      <label
        className="grid gap-2 rounded-md border border-dashed p-3 text-sm font-medium"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void open(event.dataTransfer.files[0]);
        }}
      >
        {encode ? t("sourceFile") : t("encodedFile")}
        <input
          type="file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void open(file);
          }}
        />
      </label>
      {source?.name && <p className="text-sm break-all">{source.name}</p>}
      {!encode && (
        <label className="grid gap-2 text-sm font-medium">
          {t("encodedText")}
          <Textarea
            spellCheck={false}
            autoComplete="off"
            className="font-mono"
            value={typeof source?.value === "string" ? source.value : ""}
            onChange={(event) => edit(event.target.value)}
          />
        </label>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={urlSafe}
          onChange={(event) => setUrlSafe(event.target.checked)}
        />
        {t("urlSafe")}
      </label>
      <p className="text-muted-foreground text-sm">
        {t("limit", { count: maxFileSize })}
      </p>
      <p role="status" className="text-sm">
        {status && tf(status, { count: inputLimit })}
        {result?.error === "tooLarge" && tf("tooLarge", { count: maxFileSize })}
        {result?.error === "invalid" && t("invalid")}
        {result?.content !== undefined &&
          tf("byteCount", { count: result.size })}
      </p>
      {result?.content !== undefined && (
        <>
          {result.hex && (
            <p className="text-sm">
              {tf("firstBytes")} <code className="break-all">{result.hex}</code>
            </p>
          )}
          {typeof result.content === "string" ? (
            <>
              <div className="space-y-1">
                <p className="text-sm">{t("preview")}</p>
                <pre className="bg-muted max-h-40 overflow-auto rounded-md p-3 text-sm break-all whitespace-pre-wrap">
                  {result.content.slice(0, previewChars)}
                  {result.content.length > previewChars ? "…" : ""}
                </pre>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm">{t("encodedText")}</span>
                <CopyButton value={result.content} />
                <DownloadButton
                  filename={`${source?.name}.b64`}
                  content={result.content}
                  mimeType="text/plain;charset=utf-8"
                />
              </div>
            </>
          ) : (
            <>
              <label className="grid gap-2 text-sm font-medium">
                {t("filename")}
                <Input
                  value={filename}
                  onChange={(event) => setFilename(event.target.value)}
                />
              </label>
              <div className="flex items-center gap-2 text-sm">
                <span>{t("decodedFile")}</span>
                <DownloadButton
                  filename={filename.trim() || "decoded.bin"}
                  content={result.content}
                />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function Base64FileModes({
  toolId,
  maxFileSize,
  children,
}: {
  toolId: string;
  maxFileSize: number;
  children: (active: boolean) => ReactNode;
}): React.ReactElement {
  const t = useTranslations("tools.base64File");
  const [mode, setMode] = useState("text");
  const encode = toolId.endsWith("-encode");
  return (
    <Tabs value={mode} onValueChange={setMode}>
      <TabsList aria-label={t("mode")}>
        <TabsTrigger value="text">{t("text")}</TabsTrigger>
        <TabsTrigger value="file">
          {encode ? t("encodeFile") : t("decodeFile")}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="text" forceMount hidden={mode !== "text"}>
        {children(mode === "text")}
      </TabsContent>
      <TabsContent value="file" forceMount hidden={mode !== "file"}>
        <FilePanel
          encode={encode}
          maxFileSize={maxFileSize}
          defaultUrlSafe={toolId.includes("base64url")}
        />
      </TabsContent>
    </Tabs>
  );
}
