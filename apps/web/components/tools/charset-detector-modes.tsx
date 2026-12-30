"use client";

import { useMemo, useRef, useState } from "react";
import type { FileModeProps } from "./workspace-modes";
import { Download, FileText, FileUp, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DownloadButton,
  downloadBlob,
} from "@/components/shared/download-button";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  byteOrderMarks,
  charsetSamples,
  inspectCharsetFile,
  withoutMarkName,
} from "@/lib/tools/charset-file";
import { cn, formatBytes } from "@/lib/utils";

type Source = {
  id: number;
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
  sample?: string;
};
const previewLength = 1200;

function firstBytes(bytes: Uint8Array): string {
  return Array.from(bytes.subarray(0, 24), (b) =>
    b.toString(16).padStart(2, "0")
  ).join(" ");
}

function FileInspector({
  maxFileSize,
  removeOnly,
}: {
  maxFileSize: number;
  removeOnly: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.charsetFile");
  const bom = useTranslations("tools.bomFile");
  const common = useTranslations("common.actions");
  const input = useTranslations("editor.input");
  const request = useRef(0);
  const [source, setSource] = useState<Source | null>(null);
  const [drag, setDrag] = useState(false);
  const [message, setMessage] = useState<
    "reading" | "tooLarge" | "readError" | null
  >(null);
  async function open(file?: File): Promise<void> {
    const current = ++request.current;
    setSource(null);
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
      setSource({ id: current, name: file.name, bytes });
      setMessage(null);
    } catch {
      if (current === request.current) setMessage("readError");
    }
  }
  return (
    <div className="min-w-0 space-y-4">
      <p className="text-muted-foreground text-sm">
        {removeOnly ? bom("fileHint") : t("fileHint")}
      </p>
      <div className="flex min-w-0 items-center gap-2">
        <label
          className={cn(
            "bg-canvas border-input hover:border-primary focus-within:ring-ring relative flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed p-4 focus-within:ring-2",
            drag && "border-primary bg-accent"
          )}
        >
          {source ? (
            <FileText className="text-primary size-6 shrink-0" aria-hidden />
          ) : (
            <FileUp className="text-primary size-6 shrink-0" aria-hidden />
          )}
          <span className="min-w-0 space-y-1 text-sm">
            <span className="block font-medium wrap-anywhere">
              {source ? <bdi>{source.name}</bdi> : t("originalTextFile")}
            </span>
            <span className="text-muted-foreground block text-xs">
              {source
                ? t("byteCount", { count: source.bytes.length })
                : input("dragAndDrop") + " · " + formatBytes(maxFileSize)}
            </span>
          </span>
          <input
            type="file"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            aria-label={t("originalTextFile")}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void open(file);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const file = e.dataTransfer.files[0];
              if (file) void open(file);
            }}
          />
        </label>
        {(source || message) && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={common("clear")}
            className="size-11"
            onClick={() => void open()}
          >
            <X aria-hidden />
          </Button>
        )}
      </div>
      {!removeOnly && (!source || source.sample) && message !== "reading" && (
        <div
          role="group"
          aria-label={t("samples")}
          className="flex flex-wrap items-center gap-2"
        >
          <span className="text-muted-foreground basis-full text-sm sm:basis-auto">
            {t("samples")}
          </span>
          {charsetSamples.map(({ label, bytes }) => (
            <Button
              type="button"
              key={label}
              className="min-h-11 px-2 text-xs sm:px-3 sm:text-sm"
              variant={source?.sample === label ? "default" : "outline"}
              aria-pressed={source?.sample === label}
              onClick={() => {
                if (source?.sample === label) return;
                setSource({
                  id: ++request.current,
                  name: `cafe-${label.toLowerCase()}.txt`,
                  bytes: new Uint8Array(bytes),
                  sample: label,
                });
                setMessage(null);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      {message && (
        <div role="status" className="text-sm">
          {t(message, { count: maxFileSize })}
        </div>
      )}
      {source && (
        <FileResult key={source.id} source={source} removeOnly={removeOnly} />
      )}
    </div>
  );
}

function FileResult({
  source: { name, bytes },
  removeOnly,
}: {
  source: Source;
  removeOnly: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.charsetFile");
  const bom = useTranslations("tools.bomFile");
  const [chosen, choose] = useState("");
  const { marks, mark, result } = useMemo(() => {
    const marks = byteOrderMarks(bytes);
    const mark =
      marks.length === 1 ? marks[0] : marks.find((m) => m.encoding === chosen);
    const result =
      removeOnly || (!mark && marks.length)
        ? null
        : inspectCharsetFile(bytes, mark);
    return { marks, mark, result };
  }, [bytes, chosen, removeOnly]);
  const offset = mark?.bytes.length ?? 0;
  const remaining = bytes.subarray(offset);
  const status = removeOnly
    ? mark
      ? bom("mark", { encoding: mark.encoding })
      : marks.length
        ? bom("ambiguous")
        : bom("noMark")
    : result
      ? t(
          `evidence.${result.evidence.kind}`,
          "encoding" in result.evidence
            ? { encoding: result.evidence.encoding }
            : undefined
        )
      : bom("ambiguous");
  return (
    <div className="space-y-4">
      <p role="status" className="text-sm font-medium">
        {status}
      </p>
      {marks.length > 1 && (
        <fieldset className="encoding-choices min-w-0">
          <legend className="mb-2 text-sm">{bom("choose")}</legend>
          <div className="flex flex-wrap gap-2">
            {marks.map((m) => (
              <label
                key={m.encoding}
                className="has-checked:border-primary has-checked:bg-accent flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <input
                  type="radio"
                  name="mark"
                  checked={mark === m}
                  onChange={() => choose(m.encoding)}
                />
                {m.encoding} · {t("byteCount", { count: m.bytes.length })}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="surface space-y-3 p-4">
        <div className="text-muted-foreground text-xs font-medium">
          {t("firstBytes")}
        </div>
        <p className="font-mono text-sm leading-6 wrap-anywhere">
          {mark && (
            <>
              <mark className="bg-accent text-primary rounded px-1 py-0.5 font-semibold">
                {firstBytes(bytes.subarray(0, offset))}
              </mark>{" "}
            </>
          )}
          {firstBytes(remaining) || (!offset && t("emptyFile"))}
        </p>
        {mark && (
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="min-w-0 flex-1 basis-48 space-y-1 text-sm">
              <p className="font-medium">
                {bom("remaining", { removed: offset, count: remaining.length })}
              </p>
              <p className="text-muted-foreground wrap-anywhere">
                <bdi>{withoutMarkName(name)}</bdi>
              </p>
            </div>
            <Button
              type="button"
              className="h-auto min-h-11 max-w-full whitespace-normal"
              onClick={() =>
                downloadBlob(
                  new Blob([remaining], { type: "application/octet-stream" }),
                  withoutMarkName(name)
                )
              }
            >
              <Download aria-hidden />
              {bom("download")}
            </Button>
            <p className="text-muted-foreground basis-full text-xs leading-5">
              {bom("caution")}
            </p>
          </div>
        )}
      </div>
      {result && result.candidates.length > 0 && (
        <DecodedText key={offset} result={result} name={name} />
      )}
    </div>
  );
}

function DecodedText({
  result,
  name,
}: {
  result: ReturnType<typeof inspectCharsetFile>;
  name: string;
}): React.ReactElement {
  const t = useTranslations("tools.charsetFile");
  const [encoding, setEncoding] = useState(result.initialEncoding);
  const selected = result.candidates.find(
    (candidate) => candidate.encoding === encoding
  );
  return (
    <div className="space-y-4">
      <fieldset className="encoding-choices min-w-0">
        <legend className="mb-2 font-medium">{t("chooseEncoding")}</legend>
        <div
          className={cn(
            "grid gap-3",
            result.candidates.length > 1 && "md:grid-cols-2"
          )}
        >
          {result.candidates.map((candidate) => (
            <label
              key={candidate.encoding}
              className="has-checked:border-primary min-w-0 cursor-pointer space-y-2 rounded-md border p-3"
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
      {selected && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{t("downloadText")}</span>
          <DownloadButton
            filename={`${name}.utf8.txt`}
            content={selected.text}
            mimeType="text/plain;charset=utf-8"
          />
        </div>
      )}
    </div>
  );
}

export function CharsetDetectorModes({
  mode,
  setMode,
  children,
  maxFileSize,
  removeOnly,
}: FileModeProps & { removeOnly: boolean }): React.ReactElement {
  const bom = useTranslations("tools.bomFile");
  const t = useTranslations("tools.charsetFile");
  return (
    <Tabs value={mode} onValueChange={setMode}>
      <TabsList className="h-auto max-w-full" aria-label={t("modeLabel")}>
        <TabsTrigger className="min-h-10 whitespace-normal" value="text">
          {t("pastedText")}
        </TabsTrigger>
        <TabsTrigger className="min-h-10 whitespace-normal" value="file">
          {t("originalFile")}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="text" forceMount hidden={mode !== "text"}>
        <p className="text-muted-foreground mb-3 text-sm">
          {removeOnly ? bom("textHint") : t("textHint")}
        </p>
        {children}
      </TabsContent>
      <TabsContent
        className="mt-3 min-w-0"
        value="file"
        forceMount
        hidden={mode !== "file"}
      >
        <FileInspector removeOnly={removeOnly} maxFileSize={maxFileSize} />
      </TabsContent>
    </Tabs>
  );
}
