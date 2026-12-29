"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CopyButton } from "./copy-button";
import { cn } from "@/lib/utils";
import "@/styles/syntax.css";

const previewLimit = 4096;
const highlightLimit = 16384;
export function SnippetText({
  value,
  language,
}: {
  value: string;
  language?: string;
}): React.ReactElement {
  const ref = useRef<HTMLElement>(null);
  const [highlighted, setHighlighted] = useState<{
    value: string;
    language: string;
    html: string;
  } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (
      !element ||
      !language ||
      language === "plaintext" ||
      value.length > highlightLimit ||
      !value
    )
      return;
    let active = true;
    const load = (): void => {
      void import("@/lib/snippet-syntax")
        .then(({ highlightSnippet }) => {
          if (!active) return;
          const html = highlightSnippet(value, language);
          if (html) setHighlighted({ value, language, html });
        })
        .catch(() => {
          /* The text remains readable if the optional grammar chunk fails. */
        });
    };
    if (typeof IntersectionObserver === "undefined") load();
    else {
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          observer.disconnect();
          load();
        },
        { rootMargin: "100px" }
      );
      observer.observe(element);
      return () => {
        active = false;
        observer.disconnect();
      };
    }
    return () => {
      active = false;
    };
  }, [value, language]);
  // This is the highlighter's escaped output only. Always use a React text
  // node for raw examples, unknown languages, and the server-rendered page.
  return highlighted?.value === value && highlighted.language === language ? (
    <code ref={ref} dangerouslySetInnerHTML={{ __html: highlighted.html }} />
  ) : (
    <code ref={ref}>{value}</code>
  );
}

export function CodeSnippet({
  value,
  label,
  language,
  children,
  copyable = true,
  className,
}: {
  value: string;
  label?: string;
  language?: string;
  children?: ReactNode;
  copyable?: boolean;
  className?: string;
}): React.ReactElement {
  const [full, setFull] = useState(false);
  const t = useTranslations("tools.reference");
  const truncated = !children && value.length > previewLimit;
  const preview =
    truncated && !full
      ? value.slice(0, previewLimit).replace(/[\uD800-\uDBFF]$/, "") + "…"
      : value;
  const syntax =
    language && language !== "plaintext" && language !== "text"
      ? language
      : undefined;
  return (
    <div
      className={cn(
        "code-snippet not-prose flex min-w-0 flex-col overflow-hidden rounded-xl border",
        className
      )}
    >
      <div className="bg-muted/70 flex min-h-10 items-center gap-2 border-b pr-1 pl-3.5">
        {label && <span className="text-[13px] font-semibold">{label}</span>}
        {syntax && (
          <span className="text-muted-foreground truncate font-mono text-xs">
            {syntax}
          </span>
        )}
        {copyable && (
          <div className="ml-auto flex">
            <CopyButton
              value={value}
              size="sm"
              className="text-muted-foreground hover:text-foreground size-9 border-transparent bg-transparent p-0"
            />
          </div>
        )}
      </div>
      {children ?? (
        <pre
          tabIndex={0}
          aria-label={label}
          className="max-h-80 min-h-16 flex-1"
        >
          <SnippetText language={language} value={preview} />
        </pre>
      )}
      {truncated && (
        <button
          type="button"
          className="text-primary hover:bg-accent min-h-11 border-t py-2 text-sm font-medium"
          aria-expanded={full}
          onClick={() => setFull(!full)}
        >
          {full ? t("hide") : t("show")}
        </button>
      )}
    </div>
  );
}
