"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import {
  headerLine,
  parseCurl,
  parseHeader,
  toCurl,
  type CurlRequest,
} from "@utils-live/tools/curl-request";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function CurlRequestPreview({
  source,
  onApply,
}: {
  source: string;
  onApply: (command: string) => void;
}): React.ReactElement {
  const t = useTranslations("tools.curl");
  // Independent of the selected client. Keep a parsed request editable even
  // when e.g. fetch cannot represent an explicit GET with a body.
  const request = useMemo(() => {
    if (!source || source.length > 5 * 1024 * 1024) return;
    try {
      return parseCurl(source);
    } catch {
      // The output panel owns the parse error and any size diagnostics.
      return;
    }
  }, [source]);
  if (!request)
    return (
      <p className="text-muted-foreground flex min-h-11 items-center text-sm">
        {t("hint")}
      </p>
    );
  return <RequestEditor request={request} onApply={onApply} />;
}

function RequestEditor({
  request,
  onApply,
}: {
  request: CurlRequest;
  onApply: (command: string) => void;
}): React.ReactElement {
  const t = useTranslations("tools.curl");
  const summary = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState(request.method);
  const [url, setUrl] = useState(request.url);
  const [headers, setHeaders] = useState(() =>
    request.headers.map(headerLine).join("\n")
  );
  const [body, setBody] = useState(request.data ?? "");
  const [include, setInclude] = useState(request.data !== undefined);
  const [error, setError] = useState("");
  const duplicates =
    new Set(request.headers.map(([name]) => name.toLowerCase())).size <
    request.headers.length;
  function cancel(): void {
    setMethod(request.method);
    setUrl(request.url);
    setHeaders(request.headers.map(headerLine).join("\n"));
    setBody(request.data ?? "");
    setInclude(request.data !== undefined);
    setError("");
    setEditing(false);
    summary.current?.focus();
  }

  function apply(): void {
    try {
      const edited = {
        ...request,
        url,
        method,
        headers: headers
          .split("\n")
          .filter((line) => line.trim())
          .map(parseHeader),
      };
      if (include) edited.data = body;
      else delete edited.data;
      const command = toCurl(edited);
      parseCurl(command); // Validate the literal command before replacing any source.
      cancel();
      onApply(command);
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  return (
    <div className="bg-card min-w-0 rounded-xl border">
      <button
        ref={summary}
        type="button"
        aria-expanded={editing}
        className="hover:bg-muted focus-visible:ring-ring flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm focus-visible:ring-2"
        onClick={() => (editing ? cancel() : setEditing(true))}
      >
        <span className="bg-muted text-primary max-w-22 truncate rounded-md px-2 py-0.5 font-mono text-xs font-semibold">
          {request.method}
        </span>
        <span className="min-w-0 flex-1 truncate text-left font-mono">
          {new URL(request.url).host}
        </span>
        <span className="text-muted-foreground hidden md:mr-3 md:inline">
          {t("count", { count: request.headers.length })}
        </span>
        <span className="shrink-0 font-medium">
          {editing ? t("cancel") : t("edit")}
        </span>
        <ChevronDown
          aria-hidden
          className={editing ? "size-4 rotate-180" : "size-4"}
        />
      </button>
      {(request.insecure ||
        duplicates ||
        request.auth ||
        request.followRedirects ||
        request.compressed) && (
        <p className="text-muted-foreground px-3 pb-2 text-sm">
          {request.auth && t("auth")} {request.insecure && t("tls")}{" "}
          {(request.followRedirects || request.compressed) && t("transport")}{" "}
          {duplicates && t("duplicates")}
        </p>
      )}
      {editing && (
        <div className="grid min-w-0 gap-3 border-t p-3 text-sm">
          <p className="text-muted-foreground">{t("about")}</p>
          <div className="grid min-w-0 gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
            <label className="grid min-w-0 gap-1 font-medium">
              {t("method")}
              <Input
                value={method}
                onChange={(event) => setMethod(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                className="font-mono text-base md:text-sm"
              />
            </label>
            <label className="grid min-w-0 gap-1 font-medium">
              {t("url")}
              <Input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                className="font-mono text-base md:text-sm"
              />
            </label>
          </div>
          <label className="grid min-w-0 gap-1 font-medium">
            {t("headers")}
            <Textarea
              rows={3}
              value={headers}
              onChange={(event) => setHeaders(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              className="font-mono"
            />
          </label>
          <div className="grid min-w-0 gap-1 font-medium">
            <label className="inline-flex min-h-10 w-fit items-center gap-2">
              <input
                type="checkbox"
                className="accent-primary size-4"
                checked={include}
                onChange={(event) => setInclude(event.target.checked)}
              />
              {t("includeBody")}
            </label>
            {include && (
              <Textarea
                rows={4}
                aria-label={t("body")}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                className="font-mono"
              />
            )}
          </div>
          {error && (
            <p role="alert" className="text-destructive wrap-anywhere">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="h-11" onClick={apply}>
              {t("apply")}
            </Button>
            <Button
              type="button"
              className="h-11"
              variant="outline"
              onClick={cancel}
            >
              {t("cancel")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
