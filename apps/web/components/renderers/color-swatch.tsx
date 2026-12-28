"use client";

import { useTranslations } from "next-intl";
import {
  CSS_COLORS,
  contrastRatio,
  parseHex,
  rgbToHex,
} from "@utils-live/tools/color-utils";
import {
  asCssVariables,
  readColor,
  readStrip,
  type ColorStrip,
} from "@/lib/tools/color-workspace";
import { CopyButton } from "@/components/shared/copy-button";
import "@/styles/colors.css";

interface Presentation {
  toolId: string;
  source: string;
  report: string;
}

export function ColorValue({
  value,
  label,
  hex,
}: {
  value: string;
  label?: string;
  hex?: string;
}): React.ReactElement {
  const t = useTranslations("editor.output");
  return (
    <div className="color-value">
      {hex && (
        <span
          className="size-7 shrink-0 rounded-md border"
          aria-hidden
          style={{ backgroundColor: hex }}
        />
      )}
      <div>
        {label && (
          <span className="text-muted-foreground text-[13px]">{label}</span>
        )}
        <code>{value}</code>
      </div>
      <CopyButton
        size="sm"
        value={value}
        ariaLabel={t("copy") + " " + (label ? label + " " : "") + value}
      />
    </div>
  );
}

function Contrast({
  foreground,
  background,
}: {
  foreground: string;
  background: string;
}): React.ReactElement {
  const t = useTranslations("tools.palette");
  const ratio = contrastRatio(parseHex(foreground), parseHex(background));
  // Assess the unrounded ratio, just as the report does.
  function rating(threshold: number): React.ReactElement {
    const pass = ratio >= threshold;
    return (
      <span
        className={
          pass
            ? "font-semibold text-green-800 dark:text-green-300"
            : "font-semibold text-red-700 dark:text-red-300"
        }
      >
        {pass ? t("pass") : t("fail")}
        <small>{threshold}:1</small>
      </span>
    );
  }
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-medium">{t("contrast")}</span>
        <strong className="font-mono text-xl">{ratio.toFixed(2)}:1</strong>
      </div>
      <div
        className="mb-3 flex min-h-24 items-baseline justify-center gap-3 rounded-xl border px-4 py-5"
        style={{ color: foreground, backgroundColor: background }}
      >
        <span className="text-3xl font-semibold">{t("large")}</span>
        <span>{t("normal")}</span>
      </div>
      <table className="color-rating" aria-label={"WCAG " + t("contrast")}>
        <thead>
          <tr>
            <th scope="col">WCAG</th>
            <th scope="col">AA</th>
            <th scope="col">AAA</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t("normal")}</th>
            <td>{rating(4.5)}</td>
            <td>{rating(7)}</td>
          </tr>
          <tr>
            <th scope="row">{t("large")}</th>
            <td>{rating(3)}</td>
            <td>{rating(4.5)}</td>
          </tr>
        </tbody>
      </table>
      <ColorValue label={t("foreground")} value={foreground} hex={foreground} />
      <ColorValue label={t("background")} value={background} hex={background} />
    </>
  );
}

export function Palette({ colors, gradient }: ColorStrip): React.ReactElement {
  const t = useTranslations("tools.palette");
  return (
    <>
      <div
        className="color-band"
        aria-hidden
        style={{ backgroundImage: gradient }}
      >
        {!gradient &&
          colors.map(({ hex }, i) => (
            <span key={i} style={{ backgroundColor: hex }} />
          ))}
      </div>
      {colors.map((stop, i) => (
        <ColorValue key={i} {...stop} />
      ))}
      <div className="mt-3 flex flex-wrap gap-2">
        {gradient && (
          <CopyButton
            size="sm"
            label={t("gradient")}
            ariaLabel={t("gradient")}
            value={gradient}
          />
        )}
        <CopyButton
          size="sm"
          label={t("variables")}
          ariaLabel={t("variables")}
          value={asCssVariables(colors)}
        />
      </div>
    </>
  );
}

function Result({ toolId, source, report }: Presentation): React.ReactElement {
  const t = useTranslations("tools.palette");
  const tokens = report.match(/#[0-9a-f]{6}\b/gi) ?? [];
  const [a, b, mixed] = tokens;
  if (toolId === "color/contrast-checker" && a && b)
    return <Contrast foreground={a} background={b} />;

  const strip = readStrip(report);
  if (strip && (strip.colors.length > 1 || toolId === "color/random-color"))
    return <Palette {...strip} />;

  const rgb = readColor(toolId, source);
  const original = rgb && rgbToHex(rgb);
  const rows = report.split("\n").filter(Boolean);
  const nearest =
    toolId === "color/hex-to-color-name" ? report.split(" ")[0] : undefined;
  const named = nearest && CSS_COLORS[nearest];
  const band =
    mixed && toolId === "color/color-mixer"
      ? [a, mixed, b]
      : named
        ? [original, named]
        : tokens.length
          ? tokens
          : [original];

  return (
    <>
      {band.some(Boolean) && (
        <div className="color-band" aria-hidden>
          {band.map(
            (hex, index) =>
              hex && <span key={index} style={{ backgroundColor: hex }} />
          )}
        </div>
      )}
      {named && nearest ? (
        <>
          <ColorValue value={nearest} hex={named} />
          <p className="text-muted-foreground mt-2">{report}</p>
        </>
      ) : (
        rows.map((row, i) => {
          if (!i && mixed && a && b && toolId === "color/color-mixer")
            return (
              <div key={i}>
                <ColorValue label={t("first")} value={a} hex={a} />
                <ColorValue label={t("second")} value={b} hex={b} />
              </div>
            );
          const label = /^([^:]+): (.+)$/.exec(row);
          const value = label?.[2] ?? row;
          return (
            <ColorValue
              key={i}
              value={value}
              label={label?.[1]}
              hex={/^#[0-9a-f]{6}$/i.test(value) ? value : undefined}
            />
          );
        })
      )}
    </>
  );
}

export function ColorResult(props: Presentation): React.ReactElement {
  return (
    <div className="color-preview" dir="ltr">
      <div>
        <Result {...props} />
      </div>
    </div>
  );
}
