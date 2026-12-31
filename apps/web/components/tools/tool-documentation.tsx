"use client";

import { FieldReference } from "./field-reference";
import type { SchemaField } from "@/lib/tools/form-schema";
import { ExampleGraphic } from "./example-graphic";
import type { ToolExample } from "@utils-live/tools";
import { memo, useEffect, useMemo, useState } from "react";
import { ExampleLink } from "./example-link";
import { exampleAnchors } from "@/lib/tools/example-fixture";
import {
  ArrowUp,
  BookOpen,
  Code2,
  Play,
  ShieldCheck,
  ChevronDown,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  exampleImage,
  ExampleRaster,
  ExampleImageResult,
  ExampleHistogram,
} from "./example-raster";
import { CodeSnippet } from "@/components/shared/code-snippet";
import { useHydrated } from "@/hooks/use-hydrated";
import { inputPair, pairLabels } from "@/lib/tools/comparison";
import { toolIntro } from "@/lib/tools/tool-intro";
import type { ToolNote } from "@/lib/tools/tool-notes";
import { formatBytes } from "@/lib/utils";

export interface Example extends ToolExample {
  resultLanguage?: string;
}

interface ToolDocumentationProps {
  toolId: string;
  notes?: ToolNote[];
  pairId?: string;
  name: string;
  category?: string;
  description: string;
  examples?: Example[];
  onLoadExample?: (example: Example) => void;
  selectedExample?: string;
  onSelectExample?: (index: string) => void;
  inputLanguage?: string;
  outputLanguage?: string;
  acceptedFileTypes?: string[];
  maxFileSize?: number;
  inputSchema?: SchemaField;
  optionsSchema?: SchemaField;
  outputSchema?: SchemaField;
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
  notes,
  toolId,
  pairId,
  category,
  description,
  examples = [],
  onLoadExample,
  selectedExample,
  onSelectExample,
  inputLanguage,
  outputLanguage,
  acceptedFileTypes,
  maxFileSize,
  inputSchema,
  optionsSchema,
  outputSchema,
}: ToolDocumentationProps): React.ReactElement {
  const t = useTranslations("tools.documentation");
  const ref = useTranslations("tools.reference");
  const ready = useHydrated();
  const [localExample, setLocalExample] = useState("0");
  const active = selectedExample ?? localExample;
  const select = onSelectExample ?? setLocalExample;
  const anchors = useMemo(() => exampleAnchors(examples), [examples]);

  useEffect(() => {
    // A fragment can reveal a published example. Running it is always explicit.
    function openLinkedExample(): void {
      const match = anchors.findIndex(
        (id) => "#" + encodeURIComponent(id) === window.location.hash
      );
      if (match !== -1) select(String(match));
    }
    window.addEventListener("hashchange", openLinkedExample);
    openLinkedExample();
    return () => window.removeEventListener("hashchange", openLinkedExample);
  }, [anchors, select]);
  return (
    <div className="mt-4 grid min-w-0 gap-8 md:mt-7 md:gap-10">
      {examples.length > 0 && (
        <section aria-labelledby="examples" className="relative min-w-0">
          {anchors.map((anchor) => (
            <span
              key={anchor}
              id={anchor}
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 size-px"
            />
          ))}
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
              className="text-primary flex min-h-11 min-w-0 items-center gap-1.5 text-[13px] font-medium wrap-anywhere hover:underline"
              aria-label={ref("top") + " · " + name}
            >
              <ArrowUp className="size-4 shrink-0" aria-hidden="true" />
              {name}
            </a>
          </div>
          <Tabs
            value={active}
            onValueChange={select}
            className="surface overflow-hidden"
          >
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
              const pair =
                category !== "image" && pairId && inputPair(example.input);
              const source =
                category === "image" &&
                typeof example.input !== "string" &&
                typeof example.input.input === "string" &&
                Object.keys(example.input).length === 1
                  ? example.input.input
                  : example.input;
              const structured = typeof source !== "string";
              const input =
                typeof source === "string"
                  ? source
                  : JSON.stringify(source, null, 2);
              const images =
                category === "image"
                  ? (typeof source === "string"
                      ? [source]
                      : [source.input1, source.input2]
                    ).filter(exampleImage)
                  : [];
              if (
                (toolId === "image/base64-to-image" ||
                  toolId === "image/image-to-data-url") &&
                exampleImage(example.output)
              )
                images.push(example.output);
              const raster = example.outputKind === "image";
              const descriptionOnly = example.outputKind === "description";
              const excerpt = example.outputKind === "excerpt";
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
                    <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
                      {onLoadExample && (
                        <Button
                          variant="secondary"
                          size="sm"
                          type="button"
                          className="text-primary bg-accent hover:bg-primary/15 min-h-11 px-2.5 md:min-h-9"
                          disabled={!ready}
                          onClick={() => onLoadExample(example)}
                        >
                          <Play aria-hidden="true" />
                          {t("loadExample")}
                        </Button>
                      )}
                      <ExampleLink
                        toolId={toolId}
                        anchor={anchors[i]!}
                        example={example}
                        ready={ready}
                      />
                    </div>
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
                          images.length
                            ? "plaintext"
                            : structured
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
                          <ExampleRaster
                            value={input}
                            images={images}
                            alt={t("input") + " · " + example.title}
                          />
                        ) : raster && category === "svg" ? (
                          <ExampleGraphic svg={input} title={example.title} />
                        ) : undefined}
                      </CodeSnippet>
                    )}
                    {raster ? (
                      <ExampleImageResult id={toolId} example={example} />
                    ) : (
                      <CodeSnippet
                        copyable={!descriptionOnly && !excerpt}
                        label={
                          descriptionOnly
                            ? t("resultDescription")
                            : excerpt
                              ? t("outputExcerpt")
                              : example.outputKind === "variable"
                                ? t("variableOutput")
                                : t("output")
                        }
                        value={example.output}
                        language={
                          descriptionOnly
                            ? "plaintext"
                            : (example.resultLanguage ??
                              exampleLanguage(
                                example,
                                ["to", "outputLanguage", "targetLanguage"],
                                outputLanguage ?? inputLanguage
                              ))
                        }
                      >
                        {descriptionOnly ? (
                          <p className="text-muted-foreground p-4 text-sm leading-6 wrap-anywhere">
                            {example.output}
                          </p>
                        ) : example.rgbHistogram ? (
                          <ExampleHistogram
                            bins={example.rgbHistogram}
                            report={example.output}
                          />
                        ) : category === "image" &&
                          exampleImage(example.output) ? (
                          <ExampleRaster
                            value={example.output}
                            images={[example.output]}
                            alt={t("output") + " · " + example.title}
                          />
                        ) : example.output.trimStart().startsWith("<svg") &&
                          !example.output.includes("<symbol") ? (
                          <ExampleGraphic
                            svg={example.output}
                            title={example.title}
                          />
                        ) : undefined}
                      </CodeSnippet>
                    )}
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
          {notes?.length ? (
            <div className="mt-4 max-w-prose space-y-5 text-[15px] leading-7 wrap-anywhere">
              {notes.map(({ heading, text }) => (
                <div key={heading}>
                  <h3 className="font-semibold">{heading}</h3>
                  <p className="text-muted-foreground mt-1">{text}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground mt-3 max-w-prose text-[15px] leading-7 wrap-anywhere">
              {toolIntro(description)}
            </p>
          )}
          <FieldReference
            id={toolId}
            input={inputSchema}
            options={optionsSchema}
            output={outputSchema}
            sample={examples[0]?.output ?? ""}
          />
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
          <details className="group mt-2 text-[13px]">
            <summary className="hover:text-foreground focus-visible:outline-ring flex min-h-11 cursor-pointer list-none items-start gap-2 rounded-md py-2 [&::-webkit-details-marker]:hidden">
              <ShieldCheck
                className="text-success mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span className="flex-1">{t("privacyNote")}</span>
              <ChevronDown
                className="mt-0.5 size-4 shrink-0 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-1 grid gap-2.5 border-l pl-3 wrap-anywhere">
              <p>{t("preferences")}</p>
              <p>{t("workflowDraft")}</p>
              <p>{t("counters")}</p>
            </div>
          </details>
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
