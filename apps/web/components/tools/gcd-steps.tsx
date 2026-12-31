"use client";

import { useTranslations } from "next-intl";
import { CopyButton } from "@/components/shared/copy-button";

export interface CommonFactors {
  gcdValue: string;
  lcmValue: string;
  count: number;
  pairs: { left: string; right: string; result: string; divisions: string[] }[];
}

export function GcdSteps({
  values,
  onCopy,
}: {
  values: CommonFactors;
  onCopy?: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.commonFactors");
  const { gcdValue, lcmValue, pairs, count } = values;
  const first = pairs[0]!;
  return (
    <section
      className="h-full min-w-0 space-y-4 overflow-auto p-3 text-sm leading-relaxed sm:p-4"
      aria-label={t("view")}
      tabIndex={0}
    >
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] gap-2">
        {(
          [
            [t("gcd"), gcdValue],
            [t("lcm"), lcmValue],
          ] as const
        ).map(([label, value]) => (
          <div
            key={label}
            className="bg-muted/40 min-w-0 rounded-xl border px-3 py-2"
          >
            <dt className="text-muted-foreground text-xs font-medium">
              {label}
            </dt>
            <dd className="mt-1 flex items-center gap-2">
              <code className="text-primary min-w-0 flex-1 text-lg font-semibold wrap-anywhere">
                {value}
              </code>
              <CopyButton
                size="sm"
                className="size-11 shrink-0"
                onCopy={onCopy}
                ariaLabel={t("copy", { label })}
                value={value}
              />
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <h2 className="text-sm font-semibold">{t("how")}</h2>
        <p className="text-muted-foreground mt-1">{t("hint")}</p>
      </div>
      {count > pairs.length + 1 && (
        <p className="font-medium">
          {t("partial", { count: pairs.length, total: count - 1 })}
        </p>
      )}
      {pairs.map(({ left, right, result, divisions }, i) => (
        <div key={i} className="min-w-0 space-y-1 border-t pt-3">
          <p
            className="text-primary font-mono font-semibold wrap-anywhere"
            dir="ltr"
          >
            GCD({left}, {right}) = {result}
          </p>
          {divisions.length ? (
            <ol
              className="space-y-1 font-mono text-[13px] wrap-anywhere"
              dir="ltr"
            >
              {divisions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          ) : (
            <p className="text-muted-foreground">{t("zero")}</p>
          )}
        </div>
      ))}
      {count === 2 && lcmValue !== "0" && (
        <div className="space-y-1 border-t pt-3">
          <p
            className="text-primary font-mono font-semibold wrap-anywhere"
            dir="ltr"
          >
            LCM({first.left}, {first.right}) = {lcmValue}
          </p>
          <p className="font-mono text-[13px] wrap-anywhere" dir="ltr">
            ({first.left} × {first.right}) ÷ {gcdValue} = {lcmValue}
          </p>
        </div>
      )}
      {count > 2 && lcmValue !== "0" && (
        <p className="text-muted-foreground border-t pt-3">{t("multiple")}</p>
      )}
    </section>
  );
}
