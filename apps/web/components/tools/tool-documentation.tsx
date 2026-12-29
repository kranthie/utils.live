"use client";

import { ExampleGraphic } from "./example-graphic";
import type { ToolExample } from "@utils-live/tools";
import { memo } from "react";
import { ArrowUp, BookOpen, Code2, Play, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Image from "next/image";
import { CodeSnippet } from "@/components/shared/code-snippet";
import { useHydrated } from "@/hooks/use-hydrated";
import { inputPair, pairLabels } from "@/lib/tools/comparison";
import { toolIntro } from "@/lib/tools/tool-intro";
import { formatBytes } from "@/lib/utils";

export interface Example extends ToolExample {
  resultLanguage?: string;
}

interface ToolDocumentationProps {
  pairId?: string;
  name: string;
  category?: string;
  description: string;
  examples?: Example[];
  onLoadExample?: (example: Example) => void;
  inputLanguage?: string;
  outputLanguage?: string;
  acceptedFileTypes?: string[];
  maxFileSize?: number;
  fields?: Record<string, { description?: string }>;
}

function exampleLanguage(
  example: Example,
  keys: string[],
  fallback?: string
): string | undefined {
  for (const key of keys) {
    const lang = example.options?.[key];
    if (typeof lang === "string" && lang !== "auto") return lang;
  }
  return fallback;
}

export const ToolDocumentation = memo(function ToolDocumentation({
  name,
  pairId,
  category,
  description,
  examples = [],
  onLoadExample,
  inputLanguage,
  outputLanguage,
  acceptedFileTypes,
  maxFileSize,
  fields,
}: ToolDocumentationProps): React.ReactElement {
  const t = useTranslations("tools.documentation");
  const ref = useTranslations("tools.reference");
  const ready = useHydrated();
  const options = Object.entries(fields ?? {}).filter(
    ([, field]) => field.description
  );
  return (
    <div className="mt-4 grid min-w-0 gap-8 md:mt-7 md:gap-10">
      {examples.length > 0 && (
        <section aria-labelledby="examples" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
            <h2
              className="section-title flex items-center gap-2"
              id="examples"
              tabIndex={-1}
            >
              <Code2 className="text-primary size-5" aria-hidden="true" />
              {t("examples")}
            </h2>
            <a
              href="#workspace"
              className="text-primary flex min-h-11 items-center gap-1.5 text-[13px] font-medium hover:underline"
            >
              <ArrowUp className="size-4" aria-hidden="true" />
              {ref("top")}
            </a>
          </div>
          <Tabs defaultValue="0" className="surface overflow-hidden">
            <TabsList
              aria-label={t("examples")}
              className="bg-muted/60 flex h-auto w-full flex-wrap justify-start gap-1 rounded-none border-b px-3 pt-2 pb-0 sm:px-5"
            >
              {examples.map((example, i) => (
                <TabsTrigger
                  value={String(i)}
                  key={i}
                  className="data-[state=active]:border-primary data-[state=active]:text-primary hover:text-primary min-h-11 min-w-0 rounded-none border-b-2 border-transparent px-2.5 py-2 text-left wrap-anywhere whitespace-normal data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                >
                  {example.title}
                </TabsTrigger>
              ))}
            </TabsList>
            {examples.map((example, i) => {
              const pair = pairId && inputPair(example.input);
              const structured = typeof example.input !== "string";
              const input =
                typeof example.input === "string"
                  ? example.input
                  : JSON.stringify(example.input, null, 2);
              // Only small raster fixtures from the catalog are rendered here.
              const images =
                category === "image"
                  ? (typeof example.input === "string"
                      ? [example.input]
                      : [example.input.input1, example.input.input2]
                    ).filter(
                      (v): v is string =>
                        typeof v === "string" &&
                        v.length < 12000 &&
                        /^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(
                          v
                        )
                    )
                  : [];
              return (
                <TabsContent
                  key={i}
                  value={String(i)}
                  className="mt-0 grid min-w-0 gap-4 p-3.5 focus-visible:ring-inset sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                    <p className="text-muted-foreground min-w-0 flex-[1_1_20rem] text-sm leading-relaxed wrap-anywhere">
                      {example.description}
                    </p>
                    {onLoadExample && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="text-primary bg-accent hover:bg-primary/15 min-h-11 md:min-h-9"
                        disabled={!ready}
                        onClick={() => onLoadExample(example)}
                      >
                        <Play aria-hidden="true" />
                        {t("loadExample")}
                      </Button>
                    )}
                  </div>
                  <div className="grid min-w-0 gap-3 md:grid-cols-2">
                    {pair && pairId ? (
                      <div className="grid min-w-0 content-start gap-3">
                        {pair.map((value, index) => (
                          <CodeSnippet
                            key={index}
                            label={pairLabels(pairId)[index]}
                            value={value}
                            language={inputLanguage}
                          />
                        ))}
                      </div>
                    ) : (
                      <CodeSnippet
                        label={t("input")}
                        value={input}
                        language={
                          structured
                            ? "json"
                            : exampleLanguage(
                                example,
                                [
                                  "from",
                                  "language",
                                  "inputLanguage",
                                  "sourceLanguage",
                                ],
                                inputLanguage
                              )
                        }
                      >
                        {images.length > 0 ? (
                          <div className="px-3 py-2">
                            <div className="flex gap-3">
                              {images.map((src, index) => (
                                <span
                                  className="bg-muted relative h-24 min-w-0 flex-1 rounded-md"
                                  key={index}
                                >
                                  <Image
                                    unoptimized
                                    src={src}
                                    alt={t("input") + " " + (index + 1)}
                                    fill
                                    style={{ objectFit: "contain" }}
                                  />
                                </span>
                              ))}
                            </div>
                            <details className="mt-2">
                              <summary className="text-muted-foreground cursor-pointer py-2 font-mono text-xs">
                                Base64
                              </summary>
                              <pre
                                tabIndex={0}
                                aria-label={t("input")}
                                className="max-h-52"
                              >
                                <code>{input}</code>
                              </pre>
                            </details>
                          </div>
                        ) : undefined}
                      </CodeSnippet>
                    )}
                    <CodeSnippet
                      label={
                        example.outputKind === "variable"
                          ? t("variableOutput")
                          : t("output")
                      }
                      value={example.output}
                      language={
                        example.resultLanguage ??
                        exampleLanguage(
                          example,
                          ["to", "outputLanguage", "targetLanguage"],
                          outputLanguage ?? inputLanguage
                        )
                      }
                    >
                      {example.output.trimStart().startsWith("<svg") &&
                      !example.output.includes("<symbol") ? (
                        <ExampleGraphic
                          svg={example.output}
                          title={example.title}
                        />
                      ) : undefined}
                    </CodeSnippet>
                  </div>
                  {example.options &&
                    Object.keys(example.options).length > 0 && (
                      <CodeSnippet
                        label={t("options")}
                        value={JSON.stringify(example.options, null, 2)}
                        language="json"
                      />
                    )}
                </TabsContent>
              );
            })}
          </Tabs>
        </section>
      )}
      <section
        aria-labelledby="documentation"
        className="grid min-w-0 gap-5 border-t pt-7 md:grid-cols-[minmax(0,1fr)_minmax(14rem,30%)] md:gap-10"
      >
        <div className="min-w-0">
          <h2
            id="documentation"
            tabIndex={-1}
            className="section-title flex items-center gap-2"
          >
            <BookOpen aria-hidden="true" className="text-primary size-5" />
            {t("title")}
          </h2>
          <p className="text-muted-foreground mt-3 max-w-prose text-[15px] leading-7 wrap-anywhere">
            {toolIntro(description)}
          </p>
          {options.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-1 text-sm font-semibold">{ref("options")}</h3>
              <dl className="divide-y">
                {options.map(([key, field]) => (
                  <div
                    key={key}
                    className="grid min-w-0 gap-1 py-3 text-sm sm:grid-cols-[minmax(8rem,25%)_1fr] sm:gap-4"
                  >
                    <dt className="font-mono text-[13px] wrap-anywhere">
                      {key}
                    </dt>
                    <dd className="text-muted-foreground wrap-anywhere">
                      {field.description}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
        <div className="text-muted-foreground min-w-0 space-y-4 self-start text-sm leading-relaxed md:border-l md:pl-6">
          {acceptedFileTypes && acceptedFileTypes.length > 0 && (
            <div>
              <h3 className="text-foreground mb-1 font-semibold">
                {ref("upload")}
              </h3>
              <p className="font-mono text-xs leading-5 wrap-anywhere">
                {acceptedFileTypes.join(", ")}
              </p>
              {maxFileSize && (
                <p className="mt-1 text-[13px]">
                  {ref("max", { size: formatBytes(maxFileSize) })}
                </p>
              )}
            </div>
          )}
          <p className="flex gap-2 text-[13px]">
            <ShieldCheck
              className="text-success mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            {t("privacyNote")}
          </p>
          <a
            className="text-primary flex min-h-11 items-center gap-1.5 text-[13px] font-medium hover:underline"
            href="#workspace"
          >
            <ArrowUp className="size-4" aria-hidden="true" />
            {name}
          </a>
        </div>
      </section>
    </div>
  );
});
