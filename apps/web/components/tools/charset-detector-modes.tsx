"use client";

import { Activity, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { DownloadButton } from "@/components/shared/download-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { inspectCharsetFile } from "@/lib/tools/charset-file";

type FileResult = ReturnType<typeof inspectCharsetFile> & {
  name: string;
  size: number;
  hex: string;
};

const previewLength = 1200;

function FileInspector({
  maxFileSize,
}: {
  maxFileSize: number;
}): React.ReactElement {
  const t = useTranslations("tools.charsetFile");
  const request = useRef(0);
  const [result, setResult] = useState<FileResult | null>(null);
  const [encoding, setEncoding] = useState("");
  const [message, setMessage] = useState<
    "reading" | "tooLarge" | "readError" | null
  >(null);
  const selected = result?.candidates.find(
    (candidate) => candidate.encoding === encoding
  );
  async function open(file?: File): Promise<void> {
    const current = ++request.current;
    setResult(null);
    setEncoding("");
    if (!file) {
      setMessage(null);
      return;
    }
    if (file.size > maxFileSize) {
      setMessage("tooLarge");
      return;
    }
    setMessage("reading");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (current !== request.current) return;
      const inspection = inspectCharsetFile(bytes);
      setResult({
        ...inspection,
        name: file.name,
        size: bytes.length,
        hex: Array.from(bytes.subarray(0, 24), (b) =>
          b.toString(16).padStart(2, "0")
        ).join(" "),
      });
      setEncoding(inspection.initialEncoding);
      setMessage(null);
    } catch {
      if (current === request.current) setMessage("readError");
    }
  }
  return (
    <div className="space-y-4">
      <label className="grid gap-2 text-sm font-medium">
        {t("originalTextFile")}
        <input
          type="file"
          className="border-input rounded-md border p-2"
          onChange={(event) => void open(event.target.files?.[0])}
        />
      </label>
      <p className="text-muted-foreground text-sm">{t("fileHint")}</p>
      <p role="status" className="text-sm">
        {result &&
          t(
            `evidence.${result.evidence.kind}`,
            "encoding" in result.evidence
              ? { encoding: result.evidence.encoding }
              : undefined
          )}
        {message && t(message, { count: maxFileSize })}
      </p>
      {result && (
        <>
          <p className="text-sm">
            {t("byteCount", { count: result.size })}
            {result.hex && (
              <>
                {" "}
                · {t("firstBytes")}{" "}
                <code className="break-all">{result.hex}</code>
              </>
            )}
          </p>
          {result.candidates.length > 0 && (
            <fieldset>
              <legend className="mb-2 font-medium">
                {t("chooseEncoding")}
              </legend>
              <div className="grid gap-3 md:grid-cols-2">
                {result.candidates.map((candidate) => (
                  <label
                    key={candidate.encoding}
                    className="min-w-0 space-y-2 rounded-md border p-3"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="source-encoding"
                        value={candidate.encoding}
                        checked={encoding === candidate.encoding}
                        onChange={() => setEncoding(candidate.encoding)}
                      />
                      {candidate.encoding}
                    </span>
                    <span
                      className="bg-muted block max-h-40 overflow-auto rounded p-2 font-mono text-sm break-all whitespace-pre-wrap"
                      dir="auto"
                    >
                      {candidate.text.slice(0, previewLength) || t("emptyFile")}
                    </span>
                  </label>
                ))}
              </div>
              <p className="text-muted-foreground mt-2 text-xs">
                {t("previewHint", { count: previewLength })}
              </p>
            </fieldset>
          )}
          {selected && (
            <div className="flex items-center gap-2 text-sm">
              <span>{t("downloadText")}</span>
              <DownloadButton
                filename={`${result.name}.utf8.txt`}
                content={selected.text}
                mimeType="text/plain;charset=utf-8"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function CharsetDetectorModes({
  children,
  maxFileSize,
}: {
  children: ReactNode;
  maxFileSize: number;
}): React.ReactElement {
  const t = useTranslations("tools.charsetFile");
  const [mode, setMode] = useState("text");
  return (
    <Tabs value={mode} onValueChange={setMode}>
      <TabsList aria-label={t("modeLabel")}>
        <TabsTrigger value="text">{t("pastedText")}</TabsTrigger>
        <TabsTrigger value="file">{t("originalFile")}</TabsTrigger>
      </TabsList>
      <TabsContent value="text" forceMount hidden={mode !== "text"}>
        <Activity mode={mode === "text" ? "visible" : "hidden"}>
          <p className="text-muted-foreground mb-3 text-sm">{t("textHint")}</p>
          {children}
        </Activity>
      </TabsContent>
      <TabsContent value="file" forceMount hidden={mode !== "file"}>
        <Activity mode={mode === "file" ? "visible" : "hidden"}>
          <FileInspector maxFileSize={maxFileSize} />
        </Activity>
      </TabsContent>
    </Tabs>
  );
}
