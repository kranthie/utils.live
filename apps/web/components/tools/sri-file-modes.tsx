"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  computeSriDigests,
  sriAlgorithms,
  verifySriDigests,
  type SriDigests,
} from "@utils-live/tools/subresource-integrity";
import { CopyButton } from "@/components/shared/copy-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type FileResult = { name: string; bytes: number; digests: SriDigests };
type ReadStatus = "reading" | "tooLarge" | "readError" | null;

export function SriFileModes({
  children,
  maxFileSize,
}: {
  children: (active: boolean) => ReactNode;
  maxFileSize: number;
}): React.ReactElement {
  const t = useTranslations("tools.sriFile");
  const tf = useTranslations("tools.charsetFile");
  const [mode, setMode] = useState("text");
  const [result, setResult] = useState<FileResult | null>(null);
  const [status, setStatus] = useState<ReadStatus>(null);
  const [expected, setExpected] = useState("");
  const revision = useRef(0);
  const verification =
    result && expected.trim()
      ? verifySriDigests(expected, result.digests)
      : null;

  async function open(file?: File): Promise<void> {
    if (!file) return;
    const current = ++revision.current;
    setResult(null);
    if (file.size > maxFileSize) {
      setStatus("tooLarge");
      return;
    }
    setStatus("reading");
    try {
      const bytes = await file.arrayBuffer();
      if (current !== revision.current) return;
      const digests = await computeSriDigests(bytes);
      if (current !== revision.current) return;
      setResult({ name: file.name, bytes: bytes.byteLength, digests });
      setStatus(null);
    } catch {
      if (current === revision.current) setStatus("readError");
    }
  }

  return (
    <Tabs value={mode} onValueChange={setMode}>
      <TabsList aria-label={t("mode")}>
        <TabsTrigger value="text">{tf("pastedText")}</TabsTrigger>
        <TabsTrigger value="file">{tf("originalFile")}</TabsTrigger>
      </TabsList>
      <TabsContent value="text" forceMount hidden={mode !== "text"}>
        <p className="text-muted-foreground mb-3 text-sm">{t("textHint")}</p>
        {children(mode === "text")}
      </TabsContent>
      <TabsContent
        value="file"
        forceMount
        hidden={mode !== "file"}
        className="space-y-4"
      >
        <label
          className="grid gap-2 rounded-md border border-dashed p-3 text-sm font-medium"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void open(event.dataTransfer.files[0]);
          }}
        >
          {t("source")}
          <input
            type="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void open(file);
            }}
          />
        </label>
        <p className="text-muted-foreground text-sm">
          {tf("tooLarge", { count: maxFileSize })}
        </p>
        <p role="status" className="text-sm break-all">
          {status && tf(status, { count: maxFileSize })}
          {result && (
            <>
              <bdi>{result.name}</bdi> ·{" "}
              {tf("byteCount", { count: result.bytes })}
            </>
          )}
        </p>
        {result && (
          <dl className="space-y-2">
            {sriAlgorithms.map((algorithm) => (
              <div
                key={algorithm}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 rounded-md border p-3"
              >
                <dt className="col-span-2 text-sm font-medium">
                  SHA-{algorithm.slice(3)}
                </dt>
                <dd className="contents">
                  <code className="text-sm break-all" dir="ltr">
                    {result.digests[algorithm]}
                  </code>
                  <CopyButton value={result.digests[algorithm]} />
                </dd>
              </div>
            ))}
          </dl>
        )}
        <label className="grid gap-2 text-sm font-medium">
          {t("expected")}
          <Textarea
            value={expected}
            onChange={(event) => setExpected(event.target.value)}
            spellCheck={false}
            autoComplete="off"
            dir="ltr"
            className="font-mono"
            placeholder={'integrity="sha384-…"'}
          />
        </label>
        <p className="text-muted-foreground text-sm">{t("comparisonHint")}</p>
        <p role="status" className="text-sm">
          {verification &&
            (verification.status === "invalid"
              ? t("invalid")
              : t(verification.status, {
                  algorithm: "SHA-" + verification.algorithm.slice(3),
                }))}
        </p>
      </TabsContent>
    </Tabs>
  );
}
