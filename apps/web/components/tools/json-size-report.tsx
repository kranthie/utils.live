"use client";

import { useFormatter, useTranslations } from "next-intl";
import { CopyButton } from "@/components/shared/copy-button";

export interface JsonSizeSummary {
  totalSize: number;
  minifiedSize: number;
  largestKeys: { path: string; size: number }[];
}

// The analyzer measures the original tokens. Re-serializing parsed values in
// this view could change number precision, escape sequences and key counts.
export function JsonSizeReport({
  totalSize,
  minifiedSize,
  largestKeys,
}: JsonSizeSummary): React.ReactElement {
  const t = useTranslations("tools.jsonSize");
  const copy = useTranslations("common.actions");
  const format = useFormatter();
  const bytes = (n: number): string => format.number(n) + " B";
  const share = (n: number): string =>
    format.number(n, { style: "percent", maximumFractionDigits: 1 });
  const savings = totalSize - minifiedSize;
  return (
    <section
      aria-label={t("view")}
      tabIndex={0}
      className="focus-visible:ring-ring h-full min-w-0 overflow-auto p-4 text-sm focus-visible:ring-2 focus-visible:ring-inset sm:p-5"
    >
      <dl className="grid min-w-0 grid-cols-2 gap-3 wrap-anywhere">
        {(
          [
            [t("original"), totalSize],
            [t("compact"), minifiedSize],
          ] as const
        ).map(([name, size]) => (
          <div className="bg-muted/60 rounded-xl p-3" key={name}>
            <dt className="text-muted-foreground text-[13px]">{name}</dt>
            <dd className="mt-1 text-base font-semibold tabular-nums sm:text-lg">
              {bytes(size)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-primary mt-3 font-medium">
        {t("saved")} · {bytes(savings)} ({share(savings / totalSize)})
      </p>
      {largestKeys.length > 0 && (
        <>
          <h2 className="mt-6 font-semibold">{t("largest")}</h2>
          <p className="text-muted-foreground mt-1 text-[13px] leading-relaxed">
            {t("overlap")}
          </p>
          <ol className="mt-2 grid gap-1">
            {largestKeys.map(({ path, size }, index) => (
              <li key={index} className="flex min-w-0 items-center gap-2">
                <div className="min-w-0 flex-1 py-1">
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                    <code
                      className="min-w-0 text-[13px] wrap-anywhere"
                      dir="ltr"
                    >
                      {path}
                    </code>
                    <span className="text-muted-foreground text-[13px] tabular-nums">
                      {bytes(size)} · {share(size / minifiedSize)}
                    </span>
                  </div>
                  <div
                    className="bg-muted mt-1.5 h-1.5 overflow-hidden rounded-full"
                    aria-hidden="true"
                  >
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{ width: (size / minifiedSize) * 100 + "%" }}
                    />
                  </div>
                </div>
                <CopyButton
                  value={path}
                  ariaLabel={copy("copy") + " · " + path}
                  className="size-11 shrink-0"
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
