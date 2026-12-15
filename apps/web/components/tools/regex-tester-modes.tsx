"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  editSuite,
  evaluateSuite,
  maxCases,
  maxCaseLength,
  maxPatternLength,
  maxFlagsLength,
  parseSuite,
  readDraft,
  storageKey,
  suiteSizeLimit,
  type CaseResult,
  type DraftCase,
  type DraftSuite,
} from "@/lib/tools/regex-suite";

const emptyCase: DraftCase = { input: "", match: true, captures: "" };

function SuiteEditor({
  initial,
  single,
}: {
  initial: DraftSuite;
  single: Pick<DraftSuite, "pattern" | "flags">;
}): React.ReactElement {
  const workspace = useTranslations("tools.regexWorkspace");
  const t = useTranslations("tools.regexSuite");
  const [draft, setDraft] = useState(initial);
  const [results, setResults] = useState<CaseResult[]>();
  const [status, setStatus] = useState("");
  const [running, setRunning] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const revision = useRef(0);
  const importInput = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      pending.current?.abort();
      revision.current++;
    },
    []
  );

  function change(next: DraftSuite): void {
    revision.current++;
    pending.current?.abort();
    setRunning(false);
    setResults(undefined);
    setStatus("");
    setDraft(next);
  }

  function updateCase(index: number, edit: Partial<DraftCase>): void {
    change({
      ...draft,
      cases: draft.cases.map((item, i) =>
        i === index ? { ...item, ...edit } : item
      ),
    });
  }

  async function act(action: "run" | "save" | "export"): Promise<void> {
    const parsed = readDraft(draft);
    if ("invalidLength" in parsed) {
      setStatus(
        t("lengthLimit", { pattern: maxPatternLength, flags: maxFlagsLength })
      );
      return;
    }
    if (!("suite" in parsed)) {
      setStatus(
        "invalidCase" in parsed
          ? t("invalidCaptures", { n: parsed.invalidCase })
          : t("tooLarge")
      );
      return;
    }
    if (action === "save") {
      try {
        localStorage.setItem(storageKey, JSON.stringify(parsed.suite));
        setStatus(t("saved"));
      } catch {
        setStatus(t("storageError"));
      }
      return;
    }
    if (action === "export") {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(parsed.suite, null, 2)], {
          type: "application/json",
        })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "regex-suite.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setRunning(true);
    setStatus(t("running"));
    setResults(undefined);
    try {
      const reply = await evaluateSuite(parsed.suite, controller.signal);
      if (controller.signal.aborted) return;
      if ("invalidPattern" in reply) {
        setStatus(t("invalidPattern", { reason: reply.invalidPattern }));
      } else {
        setResults(reply.results);
        setStatus(
          t("summary", {
            passed: reply.results.filter((row) => row.passed).length,
            total: reply.results.length,
          })
        );
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setStatus(
          error instanceof Error && error.message === "timeout"
            ? t("timeout")
            : t("workerError")
        );
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setRunning(false);
      }
    }
  }

  function open(contents: string): void {
    try {
      change(editSuite(parseSuite(contents)));
      setStatus(t("opened"));
    } catch {
      setStatus(t("invalidFile"));
    }
  }

  function readStored(remove: boolean): void {
    try {
      const contents = localStorage.getItem(storageKey);
      if (contents === null) {
        setStatus(t("missing"));
        return;
      }
      if (remove) {
        localStorage.removeItem(storageKey);
        setStatus(t("deleted"));
      } else open(contents);
    } catch {
      setStatus(t("storageError"));
    }
  }

  async function importFile(file: File | undefined): Promise<void> {
    if (!file) return;
    const ticket = ++revision.current;
    if (file.size > suiteSizeLimit) {
      setStatus(t("tooLarge"));
      return;
    }
    try {
      const contents = await file.text();
      if (ticket === revision.current) open(contents);
    } catch {
      if (ticket === revision.current) setStatus(t("invalidFile"));
    }
  }

  return (
    <section
      className="grid min-w-0 gap-4"
      aria-label={t("suite")}
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
          event.preventDefault();
          if (!running) void act("run");
        }
      }}
    >
      <p className="text-muted-foreground text-sm">{t("semantics")}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <label className="grid gap-1 text-sm">
          {t("pattern")}
          <Textarea
            rows={1}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing)
                e.preventDefault();
            }}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            className="field-sizing-content max-h-32 min-h-11 resize-y font-mono break-all"
            maxLength={maxPatternLength}
            value={draft.pattern}
            onChange={(event) =>
              change({ ...draft, pattern: event.target.value })
            }
          />
        </label>
        <label className="grid gap-1 text-sm">
          {t("flags")}
          <Input
            spellCheck={false}
            autoComplete="off"
            className="font-mono"
            maxLength={maxFlagsLength}
            value={draft.flags}
            onChange={(event) =>
              change({ ...draft, flags: event.target.value })
            }
          />
        </label>
      </div>
      {(draft.pattern !== single.pattern || draft.flags !== single.flags) && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-11 whitespace-normal"
          onClick={() => change({ ...draft, ...single })}
        >
          {workspace("reuse")}
        </Button>
      )}
      {draft.cases.map((item, index) => {
        const result = results?.[index];
        return (
          <fieldset
            key={index}
            className="grid min-w-0 gap-3 rounded-md border p-3"
          >
            <legend className="px-1 text-sm font-medium">
              {t("case", { n: index + 1 })}
            </legend>
            <label className="grid gap-1 text-sm">
              {t("input")}
              <Textarea
                spellCheck={false}
                className="min-h-14 font-mono"
                value={item.input}
                maxLength={maxCaseLength}
                onChange={(event) =>
                  updateCase(index, { input: event.target.value })
                }
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={item.match}
                  onChange={(event) =>
                    updateCase(index, { match: event.target.checked })
                  }
                />
                {t("expectMatch")}
              </label>
              {draft.cases.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    change({
                      ...draft,
                      cases: draft.cases.filter((_, i) => i !== index),
                    })
                  }
                >
                  {t("remove")}
                </Button>
              )}
            </div>
            {item.match && (
              <label className="grid gap-1 text-sm">
                {t("captures")}
                <Input
                  spellCheck={false}
                  className="font-mono"
                  value={item.captures}
                  placeholder={'["abc", null]'}
                  maxLength={maxCaseLength}
                  onChange={(event) =>
                    updateCase(index, { captures: event.target.value })
                  }
                />
              </label>
            )}
            {result && (
              <div className="border-t pt-2 text-sm wrap-anywhere">
                <strong>{result.passed ? t("pass") : t("fail")}</strong>
                {result.actual ? (
                  <>
                    <p>
                      {t("actual", { index: result.actual.index })}{" "}
                      <code>{JSON.stringify(result.actual.text)}</code>
                    </p>
                    {result.actual.captureCount > 0 && (
                      <p>
                        {t("actualCaptures", { n: result.actual.captureCount })}{" "}
                        <code>{JSON.stringify(result.actual.captures)}</code>
                        {result.actual.captureCount >
                          result.actual.captures.length && " …"}
                      </p>
                    )}
                  </>
                ) : (
                  <p>{t("noMatch")}</p>
                )}
              </div>
            )}
          </fieldset>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void act("run")} disabled={running}>
          {t("run")}
        </Button>
        <Button
          variant="outline"
          disabled={draft.cases.length >= maxCases}
          onClick={() =>
            change({ ...draft, cases: [...draft.cases, emptyCase] })
          }
        >
          {t("add")}
        </Button>
      </div>
      <p
        role="status"
        aria-atomic="true"
        className="min-h-5 text-sm wrap-anywhere"
      >
        {status}
      </p>
      <div className="grid gap-2 border-t pt-3">
        <p className="text-muted-foreground text-sm">{t("storageHint")}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void act("save")}>
            {t("save")}
          </Button>
          <Button variant="outline" size="sm" onClick={() => readStored(false)}>
            {t("reopen")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => readStored(true)}>
            {t("delete")}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void act("export")}
          >
            {t("export")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => importInput.current?.click()}
          >
            {t("import")}
          </Button>
          <input
            ref={importInput}
            type="file"
            hidden
            aria-label={t("import")}
            accept="application/json,.json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void importFile(file);
            }}
          />
        </div>
      </div>
    </section>
  );
}

export function RegexTesterModes({
  children,
}: {
  children: (
    rememberOptions: (values: Record<string, unknown>) => void,
    active: boolean
  ) => ReactNode;
}): React.ReactElement {
  const t = useTranslations("tools.regexSuite");
  const [options, rememberOptions] = useState<Record<string, unknown>>({});
  const single = {
    pattern: typeof options.pattern === "string" ? options.pattern : "\\w+",
    flags: typeof options.flags === "string" ? options.flags : "g",
  };
  const [mode, setMode] = useState("single");
  const [initial, setInitial] = useState<DraftSuite | null>(null);
  return (
    <Tabs
      value={mode}
      onValueChange={(next) => {
        if (next === "suite" && !initial) {
          setInitial({
            ...single,
            cases: [emptyCase],
          });
        }
        setMode(next);
      }}
    >
      <TabsList aria-label={t("modes")}>
        <TabsTrigger value="single">{t("single")}</TabsTrigger>
        <TabsTrigger value="suite">{t("suite")}</TabsTrigger>
      </TabsList>
      <TabsContent value="single" forceMount hidden={mode !== "single"}>
        {children(rememberOptions, mode === "single")}
      </TabsContent>
      <TabsContent value="suite" forceMount hidden={mode !== "suite"}>
        {initial && <SuiteEditor initial={initial} single={single} />}
      </TabsContent>
    </Tabs>
  );
}
